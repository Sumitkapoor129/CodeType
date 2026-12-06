import React from 'react';
import { Link } from 'react-router-dom';
import { HashRouter as Router, Routes, Route } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext';
import Layout from './components/Layout';
import Dashboard from './components/Dashboard';
import Leaderboard from './components/Leaderboard';
import { BookOpen, Play } from 'lucide-react';

// Placeholder until learning paths exist — never a dead end.
const Learn: React.FC = () => (
  <div className="max-w-xl mx-auto text-center py-20 animate-fade-in">
    <div className="mx-auto mb-4 w-12 h-12 rounded-xl bg-brand-500/10 border border-brand-500/20 flex items-center justify-center text-brand-400">
      <BookOpen size={24} aria-hidden="true" />
    </div>
    <h2 className="text-2xl font-bold text-white mb-2">Learning Modules</h2>
    <p className="text-slate-400 mb-6">
      Guided learning paths are coming soon. Meanwhile, timed typing tests
      already build real muscle memory.
    </p>
    <Link
      to="/"
      className="inline-flex items-center gap-2 px-6 py-3 bg-brand-600 hover:bg-brand-500 text-white rounded-lg font-semibold transition-colors"
    >
      <Play size={18} aria-hidden="true" />
      Start a typing test
    </Link>
  </div>
);

const App: React.FC = () => {
  return (
    <AuthProvider>
      <Router>
        <Routes>
          <Route path="/" element={<Layout />}>
            <Route index element={<Dashboard />} />
            <Route path="leaderboard" element={<Leaderboard />} />
            <Route path="learn" element={<Learn />} />
          </Route>
        </Routes>
      </Router>
    </AuthProvider>
  );
};

export default App;
