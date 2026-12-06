import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { User } from '../types';
import api from '../services/api';

interface AuthContextType {
  user: User | null;
  isAuthenticated: boolean;
  login: () => void;
  logout: () => void;
  addXP: (amount: number) => void;
  loading: boolean;
}


const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  // Check if user is logged in on mount
  useEffect(() => {
    const checkAuth = async () => {
      try {
        const response = await api.get('/api/auth/me');
        const d = response.data;
        // Backend returns a Mongoose doc (_id); normalize to the frontend User shape.
        setUser(d ? { id: String(d._id ?? d.id), name: d.name, email: d.email, avatar: d.avatar, xp: d.xp ?? 0, level: d.level ?? 1 } : null);
      } catch (error) {
        // Not logged in
        setUser(null);
      } finally {
        setLoading(false);
      }
    };
    checkAuth();
  }, []);

  const login = () => {
    // Redirect to backend Google OAuth endpoint (same host as the API)
    window.location.href = new URL('/auth/google', api.defaults.baseURL).toString();
  };

  const logout = async () => {
    try {
      await api.post('/api/auth/logout');
      setUser(null);
    } catch (error) {
      console.error("Logout failed", error);
    }
  };

  const addXP = async (amount: number) => {
    if (!Number.isFinite(amount) || amount <= 0) return;
    const gain = Math.min(Math.round(amount), 1000);
    // Functional update: no stale `user` closure on rapid calls; level stays in sync.
    setUser((prev) => {
      if (!prev) return prev;
      const xp = prev.xp + gain;
      return { ...prev, xp, level: Math.floor(xp / 1000) + 1 };
    });

    // Sync with backend (fire-and-forget; UI already updated)
    try {
        await api.post('/api/users/xp', { xp: gain });
    } catch (e) {
        console.error("Failed to sync XP", e);
    }
  };

  return (
    <AuthContext.Provider value={{ user, isAuthenticated: !!user, login, logout, addXP, loading }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
