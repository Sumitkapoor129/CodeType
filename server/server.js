// Entry: node server/server.js
// Env: MONGODB_URI, GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_REDIRECT_URI, JWT_SECRET, FRONTEND_URL, NODE_ENV, PORT
import dotenv from 'dotenv';
import express from 'express';
import mongoose from 'mongoose';
import cors from 'cors';
import jwt from 'jsonwebtoken';
import { OAuth2Client } from 'google-auth-library';
import cookieParser from 'cookie-parser';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 8000;
const FRONTEND_URL = (process.env.FRONTEND_URL || 'https://code-type-psi.vercel.app').replace(/\/$/, '');
const IS_PROD = process.env.NODE_ENV === 'production';
const JWT_SECRET = process.env.JWT_SECRET || 'secret';
if (!process.env.JWT_SECRET) console.warn('WARNING: JWT_SECRET not set — using insecure dev fallback. Set JWT_SECRET in production.');

app.set('trust proxy', 1); // ponytail: needed for secure cookies behind Railway/Vercel proxy

// --- tiny security headers (inline helmet-lite, no new dep) ---
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  next();
});

// --- CORS allowlist ---
const ALLOWED = new Set(['http://localhost:3000', FRONTEND_URL, 'https://codetype-production.up.railway.app']);
app.use(cors({
  origin: (origin, cb) => (!origin || ALLOWED.has(origin) ? cb(null, true) : cb(new Error('CORS blocked'))),
  credentials: true
}));
app.use(express.json({ limit: '10kb' })); // reject huge payloads early
app.use(cookieParser());
// per-request timeout (10s)
app.use((req, res, next) => { req.setTimeout(10000); res.setTimeout(10000); next(); });

// --- tiny in-memory rate limiter (no new dep) ---
// ponytail: single-instance Map; use Redis sliding-window if horizontally scaled
const hits = new Map();
function rateLimit({ windowMs = 60000, max = 120 } = {}) {
  return (req, res, next) => {
    const key = req.ip;
    const now = Date.now();
    const e = hits.get(key) || { n: 0, reset: now + windowMs };
    if (now > e.reset) { e.n = 0; e.reset = now + windowMs; }
    if (++e.n > max) return res.status(429).json({ error: 'Too many requests' });
    hits.set(key, e);
    next();
  };
}
app.use('/api/', rateLimit({ max: 120 }));
app.use(['/auth/google', '/accounts/google/login/callback'], rateLimit({ windowMs: 60000, max: 20 }));

// --- tiny TTL cache (leaderboard only) ---
// ponytail: process-local; use Redis if >1 instance
const cache = new Map();
const cacheGet = (k) => { const e = cache.get(k); if (e && e.exp > Date.now()) return e.v; cache.delete(k); };
const cacheSet = (k, v, ttlMs = 15000) => cache.set(k, { v, exp: Date.now() + ttlMs });

// --- Database ---
mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/codetyper').then(() => console.log('MongoDB Connected'))
  .catch(err => console.error('MongoDB error', err));

// --- Models ---
const userSchema = new mongoose.Schema({
  googleId: { type: String, unique: true, sparse: true, index: true },
  email: String,
  name: String,
  avatar: String,
  xp: { type: Number, default: 0 },
  level: { type: Number, default: 1 }
});
const User = mongoose.model('User', userSchema);

const resultSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  language: String,
  wpm: { type: Number, required: true },
  accuracy: { type: Number, required: true },
  mistakes: { type: Number, required: true },
  duration: Number,
  date: { type: Date, default: Date.now }
});
resultSchema.index({ userId: 1, wpm: 1, accuracy: 1, mistakes: 1 }, { unique: true });
resultSchema.index({ wpm: -1 });   // leaderboard sort
resultSchema.index({ date: -1 });  // recency filters
const Result = mongoose.model('Result', resultSchema);

const snippetSchema = new mongoose.Schema({ language: String, code: String });
snippetSchema.index({ language: 1 }); // $match + $sample filter
const Snippet = mongoose.model('Snippet', snippetSchema);

// --- helpers ---
const cookieOpts = () => ({
  httpOnly: true,
  secure: IS_PROD,                 // false on localhost so cookie is stored
  sameSite: IS_PROD ? 'none' : 'lax',
  path: '/',
  maxAge: 7 * 24 * 3600 * 1000
});
function authId(req) {
  const token = req.cookies.token;
  if (!token) return null;
  try { return jwt.verify(token, JWT_SECRET).id; } catch { return null; }
}
const num = (v, min, max) => typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max;

// --- Auth ---
const client = new OAuth2Client(
  process.env.GOOGLE_CLIENT_ID,
  process.env.GOOGLE_CLIENT_SECRET,
  process.env.GOOGLE_REDIRECT_URI
);

app.get('/auth/google', (req, res) => {
  res.redirect(client.generateAuthUrl({ access_type: 'offline', scope: ['profile', 'email'] }));
});

app.get('/accounts/google/login/callback', async (req, res) => {
  const { code } = req.query;
  if (!code) return res.status(400).send('Missing code');
  try {
    const { tokens } = await client.getToken(code);
    const ticket = await client.verifyIdToken({ idToken: tokens.id_token, audience: process.env.GOOGLE_CLIENT_ID });
    const payload = ticket.getPayload();
    const user = await User.findOneAndUpdate(
      { googleId: payload.sub },
      { $setOnInsert: { googleId: payload.sub, email: payload.email, name: payload.name, avatar: payload.picture } },
      { upsert: true, new: true }
    );
    res.cookie('token', jwt.sign({ id: user._id }, JWT_SECRET, { expiresIn: '7d' }), cookieOpts());
    res.redirect(FRONTEND_URL);
  } catch (err) {
    console.error('Auth error', err.message);
    res.status(500).send('Auth Error');
  }
});

app.get('/api/auth/me', async (req, res) => {
  const id = authId(req);
  if (!id) return res.status(401).json({ message: 'Unauthorized' });
  const user = await User.findById(id).lean();
  if (!user) return res.status(401).json({ message: 'Unauthorized' });
  res.json(user);
});

app.post('/api/auth/logout', (req, res) => {
  res.clearCookie('token', { ...cookieOpts(), maxAge: undefined });
  res.json({ message: 'Logged out' });
});

app.get('/health', (req, res) => res.json({ ok: true }));

// Get Random Snippet — $sample avoids count+skip O(n) scan
app.get('/api/snippets/random', async (req, res) => {
  const language = String(req.query.language || '').slice(0, 32);
  if (!language) return res.status(400).json({ error: 'language required' });
  try {
    const [s] = await Snippet.aggregate([{ $match: { language } }, { $sample: { size: 1 } }]);
    if (!s) return res.json({ code: `// Database empty for ${language}\n// Please seed database.\nconsole.log("Hello");`, language });
    res.json(s);
  } catch (err) {
    res.status(500).json({ error: 'Snippet fetch failed' });
  }
});

// Save Result — validated; duplicate unique-key is idempotent 200
app.post('/api/results', async (req, res) => {
  const id = authId(req);
  if (!id) return res.status(401).json({ message: 'Unauthorized' });
  const { language, wpm, accuracy, mistakes, duration } = req.body || {};
  if (!num(wpm, 0, 400) || !num(accuracy, 0, 100) || !num(mistakes, 0, 10000))
    return res.status(400).json({ error: 'Invalid wpm/accuracy/mistakes' });
  try {
    const result = await Result.create({
      userId: id,
      language: String(language || '').slice(0, 32),
      wpm, accuracy, mistakes,
      duration: num(duration, 0, 3600) ? duration : undefined
    });
    res.json(result);
  } catch (err) {
    if (err.code === 11000) return res.status(200).json({ message: 'Result already exists. Not saved again.' });
    if (err.name === 'ValidationError') return res.status(400).json({ error: err.message });
    res.status(500).json({ error: 'Save failed' });
  }
});

// Update XP — atomic $inc pipeline, no read-modify-write race
app.post('/api/users/xp', async (req, res) => {
  const id = authId(req);
  if (!id) return res.status(401).json({ message: 'Unauthorized' });
  const gain = req.body?.xp;
  if (!num(gain, 0, 10000)) return res.status(400).json({ error: 'Invalid xp' });
  try {
    const user = await User.findOneAndUpdate({ _id: id }, [
      { $set: { xp: { $add: ['$xp', gain] } } },
      { $set: { level: { $add: [{ $floor: { $divide: ['$xp', 1000] } }, 1] } } }
    ], { new: true });
    if (!user) return res.status(401).json({ message: 'Unauthorized' });
    res.json(user);
  } catch (err) {
    res.status(500).json({ error: 'XP update failed' });
  }
});

// Leaderboard — single aggregation (no populate N+1), paginated, cached 15s
app.get('/api/leaderboard', async (req, res) => {
  const page = Math.max(1, parseInt(req.query.page) || 1);
  const limit = Math.min(50, Math.max(1, parseInt(req.query.limit) || 10));
  const key = `lb:${page}:${limit}`;
  const hit = cacheGet(key);
  if (hit) return res.json(hit);
  try {
    const skip = (page - 1) * limit;
    const rows = await Result.aggregate([
      { $sort: { wpm: -1 } },
      { $skip: skip },
      { $limit: limit },
      { $lookup: { from: 'users', localField: 'userId', foreignField: '_id', as: 'u' } },
      { $unwind: { path: '$u', preserveNullAndEmptyArrays: true } },
      { $project: { wpm: 1, accuracy: 1, language: 1, date: 1, name: { $ifNull: ['$u.name', 'Unknown'] } } }
    ]);
    const out = { page, limit, data: rows.map((r, i) => ({ rank: skip + i + 1, ...r })) };
    cacheSet(key, out);
    res.json(out);
  } catch (err) {
    res.status(500).json({ error: 'Leaderboard failed' });
  }
});

// Seed — dev only (open writes would let anyone inflate the snippet collection)
app.post('/api/seed', async (req, res) => {
  if (IS_PROD) return res.status(403).json({ error: 'Disabled in production' });
  try {
    await Snippet.insertMany([
      { language: 'JavaScript', code: 'function hello() {\n  console.log("world");\n}' },
      { language: 'Python', code: 'def hello():\n    print("world")' }
    ], { ordered: false });
    res.json({ message: 'Database seeded' });
  } catch (err) {
    if (err.code === 11000 || (err.writeErrors || []).every?.(e => e.code === 11000))
      return res.json({ message: 'Database already seeded' });
    res.status(500).json({ error: 'Seed failed' });
  }
});

const server = app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
server.timeout = 15000;
server.keepAliveTimeout = 10000;
