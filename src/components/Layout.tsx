import React, { useState, useEffect } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { Terminal, LogOut, Linkedin, Instagram, Menu, X } from 'lucide-react';

const Layout: React.FC = () => {
  const { user, login, logout, isAuthenticated, loading: authLoading } = useAuth();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

  // Close the mobile menu on route change or Escape.
  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mobileOpen]);

  const isActive = (path: string) =>
    location.pathname === path
      ? 'text-brand-500 bg-brand-500/10'
      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800';

  return (
    <div className="min-h-screen w-full flex flex-col bg-dark-bg text-dark-text font-sans overflow-x-hidden">

      {/* ================= NAVBAR ================= */}
      <nav className="w-full border-b border-slate-800 bg-dark-bg/95 backdrop-blur-sm sticky top-0 z-50" aria-label="Main navigation">
        <div className="w-full max-w-7xl mx-auto px-4">
          <div className="flex justify-between items-center h-16">

            {/* Logo */}
           <Link to="/" className="flex items-center gap-2 shrink-0" aria-label="CodeTyper home">
  <div className="w-8 h-8 bg-brand-500 rounded flex items-center justify-center text-white">
    <Terminal size={18} aria-hidden="true" />
  </div>
  <span className="text-base sm:text-xl font-bold text-white whitespace-nowrap">
    Code<span className="text-brand-500">Typer</span>
  </span>
</Link>

            {/* Desktop Menu */}
            <div className="hidden md:flex items-center gap-2">
              <Link
                to="/"
                className={`px-3 py-2 rounded-md text-sm font-medium transition-colors ${isActive('/')}`}
              >
                Typing Test
              </Link>

              <Link
                to="/leaderboard"
                className={`px-3 py-2 rounded-md text-sm font-medium transition-colors ${isActive('/leaderboard')}`}
              >
                Leaderboard
              </Link>

              {isAuthenticated && (
                <Link
                  to="/learn"
                  className={`px-3 py-2 rounded-md text-sm font-medium transition-colors ${isActive('/learn')}`}
                >
                  Learn
                </Link>
              )}
            </div>

            {/* Right Section */}
            <div className="flex items-center gap-3">

              {/* Desktop Auth */}
              <div className="hidden md:flex items-center gap-4 min-h-10">
                {authLoading ? (
                  <div className="flex items-center gap-3" aria-label="Checking login status">
                    <div className="h-4 w-20 rounded bg-slate-800 animate-pulse" aria-hidden="true" />
                    <div className="w-8 h-8 rounded-full bg-slate-800 animate-pulse" aria-hidden="true" />
                  </div>
                ) : isAuthenticated && user ? (
                  <>
                    <div className="hidden lg:flex flex-col items-end">
                      <span className="text-sm text-slate-200 font-medium">
                        {user.name}
                      </span>
                      <span className="text-xs text-brand-400 tabular-nums">
                        Lvl {user.level} • {user.xp} XP
                      </span>
                    </div>

                    <img
                      src={user.avatar}
                      alt={`${user.name}'s profile picture`}
                      className="w-8 h-8 rounded-full border border-slate-600"
                    />

                    <button
                      onClick={logout}
                      aria-label="Log out"
                      title="Log out"
                      className="p-2 text-slate-400 hover:text-red-400 transition-colors"
                    >
                      <LogOut size={20} aria-hidden="true" />
                    </button>
                  </>
                ) : (
                  <button
                    onClick={login}
                    className="bg-white text-slate-900 px-4 py-2 rounded-lg font-medium hover:bg-slate-100 transition-colors"
                  >
                    Login
                  </button>
                )}
              </div>

              {/* Mobile Menu Button */}
              <button
                className="md:hidden p-2 text-slate-300"
                onClick={() => setMobileOpen(!mobileOpen)}
                aria-expanded={mobileOpen}
                aria-controls="mobile-menu"
                aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
              >
                {mobileOpen ? <X size={24} aria-hidden="true" /> : <Menu size={24} aria-hidden="true" />}
              </button>
            </div>

          </div>
        </div>

        {/* ================= MOBILE MENU ================= */}
        {mobileOpen && (
          <div id="mobile-menu" className="md:hidden w-full bg-slate-900 border-t border-slate-800 px-4 py-4 space-y-3">

            <Link
              to="/"
              onClick={() => setMobileOpen(false)}
              className={`block px-3 py-2 rounded-md text-sm font-medium ${isActive('/')}`}
            >
              Typing Test
            </Link>

            <Link
              to="/leaderboard"
              onClick={() => setMobileOpen(false)}
              className={`block px-3 py-2 rounded-md text-sm font-medium ${isActive('/leaderboard')}`}
            >
              Leaderboard
            </Link>

            {isAuthenticated && (
              <Link
                to="/learn"
                onClick={() => setMobileOpen(false)}
                className={`block px-3 py-2 rounded-md text-sm font-medium ${isActive('/learn')}`}
              >
                Learn
              </Link>
            )}

            <div className="border-t border-slate-800 pt-3">
              {authLoading ? (
                <div className="h-9 rounded-lg bg-slate-800 animate-pulse" aria-label="Checking login status" />
              ) : isAuthenticated && user ? (
                <div className="flex items-center justify-between">
                  <span className="text-sm text-slate-300">
                    {user.name} <span className="text-brand-400 text-xs tabular-nums">• Lvl {user.level}</span>
                  </span>
                  <button
                    onClick={logout}
                    aria-label="Log out"
                    className="text-red-400 text-sm font-medium px-2 py-1"
                  >
                    Logout
                  </button>
                </div>
              ) : (
                <button
                  onClick={login}
                  className="w-full bg-white text-slate-900 py-2 rounded-lg font-medium"
                >
                  Login
                </button>
              )}
            </div>
          </div>
        )}
      </nav>

      {/* ================= MAIN CONTENT ================= */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 py-6">
        <Outlet />
      </main>

      {/* ================= FOOTER ================= */}
      <footer className="w-full border-t border-slate-800 py-6">
        <div className="w-full max-w-7xl mx-auto px-4 text-center text-slate-500 text-sm flex flex-col items-center gap-4">
          <p>© 2026 CodeTyper by Sumit Kapoor. All rights reserved.</p>

          <div className="flex items-center gap-6">
            <a
              href="https://www.linkedin.com/in/sumitkapoor001"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Sumit Kapoor on LinkedIn"
              className="text-slate-500 hover:text-brand-500 transition-colors"
            >
              <Linkedin size={18} aria-hidden="true" />
            </a>

            <a
              href="https://www.instagram.com/sumit_kapoor_001/"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Sumit Kapoor on Instagram"
              className="text-slate-500 hover:text-brand-500 transition-colors"
            >
              <Instagram size={18} aria-hidden="true" />
            </a>
          </div>
        </div>
      </footer>

    </div>
  );
};

export default Layout;
