import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { LeaderboardEntry } from '../types';
import api from '../services/api';
import { RotateCcw, Play } from 'lucide-react';

const SKELETON_ROWS = [0, 1, 2, 3, 4];

const Leaderboard: React.FC = () => {
    const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    const fetchLeaderboard = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            const res = await api.get('/api/leaderboard');
            const rows = Array.isArray(res.data) ? res.data : res.data?.data ?? [];
            setEntries(rows);
            if (!Array.isArray(res.data) && !Array.isArray(res.data?.data)) console.error("Unexpected leaderboard shape", res.data);
        } catch (err) {
            console.error(err);
            setError("Couldn't load the leaderboard. Check your connection and try again.");
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchLeaderboard();
    }, [fetchLeaderboard]);

    return (
        <div className="max-w-4xl mx-auto animate-fade-in" aria-live="polite">
            <h1 className="text-3xl font-bold text-white mb-6">Global Leaderboard</h1>

            {loading ? (
                <div className="bg-dark-surface rounded-xl border border-slate-700 overflow-hidden" aria-busy="true" aria-label="Loading leaderboard">
                    <span className="sr-only">Loading leaderboard…</span>
                    <div className="divide-y divide-slate-700">
                        {SKELETON_ROWS.map((i) => (
                            <div key={i} className="flex items-center gap-4 p-4" aria-hidden="true">
                                <div className="h-5 w-10 rounded bg-slate-800 animate-pulse" />
                                <div className="h-5 w-32 rounded bg-slate-800 animate-pulse" />
                                <div className="h-5 w-16 rounded bg-slate-800 animate-pulse" />
                                <div className="h-5 w-12 rounded bg-slate-800 animate-pulse ml-auto" />
                            </div>
                        ))}
                    </div>
                </div>
            ) : error ? (
                 <div role="alert" className="bg-red-500/10 text-red-400 p-6 rounded-lg border border-red-500/20 text-center">
                    <p className="mb-4">{error}</p>
                    <button
                        onClick={fetchLeaderboard}
                        className="inline-flex items-center gap-2 px-5 py-2.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 rounded-lg text-sm font-semibold transition-colors"
                    >
                        <RotateCcw size={16} aria-hidden="true" />
                        Retry
                    </button>
                </div>
            ) : (
                <div className="bg-dark-surface rounded-xl border border-slate-700 overflow-hidden">
                    <div className="overflow-x-auto">
                    <table className="w-full min-w-[560px] text-left border-collapse">
                        <caption className="sr-only">Top typing scores ranked by words per minute</caption>
                        <thead>
                            <tr className="bg-slate-800/50 text-slate-400 text-sm uppercase tracking-wider">
                                <th scope="col" className="p-4 font-semibold">Rank</th>
                                <th scope="col" className="p-4 font-semibold">User</th>
                                <th scope="col" className="p-4 font-semibold">Language</th>
                                <th scope="col" className="p-4 font-semibold">WPM</th>
                                <th scope="col" className="p-4 font-semibold">Accuracy</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-700">
                            {entries.length === 0 && (
                                <tr>
                                    <td colSpan={5} className="p-8 text-center">
                                        <p className="text-slate-400 mb-4">No scores yet. Be the first!</p>
                                        <Link
                                            to="/"
                                            className="inline-flex items-center gap-2 px-5 py-2.5 bg-brand-600 hover:bg-brand-500 text-white rounded-lg text-sm font-semibold transition-colors"
                                        >
                                            <Play size={16} aria-hidden="true" />
                                            Start typing
                                        </Link>
                                    </td>
                                </tr>
                            )}
                            {entries.map((entry, index) => (
                                <tr key={`${entry.name}-${entry.wpm}-${index}`} className="hover:bg-slate-800/30 transition-colors">
                                    <td className="p-4">
                                        {index === 0 && <span className="text-yellow-400 font-bold">#1 👑</span>}
                                        {index === 1 && <span className="text-slate-300 font-bold">#2 🥈</span>}
                                        {index === 2 && <span className="text-amber-600 font-bold">#3 🥉</span>}
                                        {index > 2 && <span className="text-slate-500 font-mono">#{index + 1}</span>}
                                    </td>
                                    <td className="p-4 font-medium text-slate-200">{entry.name}</td>
                                    <td className="p-4">
                                        <span className="px-2 py-1 rounded-md bg-slate-800 text-xs text-brand-400 border border-slate-600">
                                            {entry.language}
                                        </span>
                                    </td>
                                    <td className="p-4 font-bold text-brand-400 tabular-nums">{entry.wpm}</td>
                                    <td className="p-4 text-emerald-400 tabular-nums">{entry.accuracy}%</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                    </div>
                </div>
            )}
            <div className="mt-4 text-center text-slate-500 text-sm">
                * Leaderboards are updated in real-time.
            </div>
        </div>
    );
};

export default Leaderboard;
