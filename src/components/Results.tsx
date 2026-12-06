import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { calculateWPM, calculateAccuracy } from '../utils/gameUtils';
import { RefreshCw, Save, Trophy, Loader2 } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

import { fetchFeedback } from '../services/geminiService';
import api from '../services/api';

interface ResultsProps {
    stats: {
        correctChars: number;
        mistakes: number;
        totalChars: number;
        timeElapsed: number;
        language: string;
    };
    onRestart: () => void;
}

const Results: React.FC<ResultsProps> = ({ stats, onRestart }) => {
    const { addXP, login, isAuthenticated } = useAuth();
    const [feedback, setFeedback] = useState("Analyzing performance...");
    const [saved, setSaved] = useState(false);
    const [saveError, setSaveError] = useState(false);
    const savedRef = useRef(false);
    const restartRef = useRef<HTMLButtonElement>(null);

    const wpm = calculateWPM(stats.correctChars, stats.timeElapsed);
    const accuracy = calculateAccuracy(stats.correctChars, stats.totalChars);
    const xpEarned = Math.round(wpm * (accuracy / 100));

    // Focus the primary next action so Enter retries instantly.
    useEffect(() => {
        restartRef.current?.focus();
    }, []);

    useEffect(() => {
        let cancelled = false;
        const getAIResponse = async () => {
            const msg = await fetchFeedback(stats.mistakes, wpm, accuracy);
            if (!cancelled) setFeedback(msg);
        };
        getAIResponse();
        return () => {
            cancelled = true;
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    useEffect(() => {
        // Guard ref prevents double-saving under StrictMode double-effects.
        const saveResult = async () => {
            if (!isAuthenticated || savedRef.current) return;
            savedRef.current = true;
            try {
                await api.post('/api/results', {
                    wpm,
                    accuracy,
                    language: stats.language,
                    mistakes: stats.mistakes,
                    duration: stats.timeElapsed
                });
                addXP(xpEarned);
                setSaved(true);
            } catch (e) {
                console.error("Failed to save result", e);
                savedRef.current = false;
                setSaveError(true);
            }
        };
        saveResult();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isAuthenticated]);

    const retrySave = () => {
        setSaveError(false);
        savedRef.current = false;
        // Re-trigger via state toggle is unnecessary — call directly:
        api.post('/api/results', {
            wpm,
            accuracy,
            language: stats.language,
            mistakes: stats.mistakes,
            duration: stats.timeElapsed
        }).then(() => {
            savedRef.current = true;
            addXP(xpEarned);
            setSaved(true);
        }).catch(() => setSaveError(true));
    };

    return (
        <div className="max-w-4xl mx-auto animate-fade-in">
            <h2 className="text-3xl font-bold text-slate-100 mb-2 text-center">Test Complete</h2>
            <p className="text-center text-slate-400 text-sm mb-8">
                {stats.language} • {stats.timeElapsed}s test
            </p>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
                <div className="bg-dark-surface p-6 rounded-xl border border-slate-700 text-center">
                    <p className="text-slate-400 text-sm uppercase tracking-wider font-semibold">WPM</p>
                    <p className="text-6xl font-bold text-brand-400 mt-2 tabular-nums">{wpm}</p>
                </div>
                <div className="bg-dark-surface p-6 rounded-xl border border-slate-700 text-center">
                    <p className="text-slate-400 text-sm uppercase tracking-wider font-semibold">Accuracy</p>
                    <p className="text-6xl font-bold text-emerald-400 mt-2 tabular-nums">{accuracy}%</p>
                </div>
                <div className="bg-dark-surface p-6 rounded-xl border border-slate-700 text-center">
                    <p className="text-slate-400 text-sm uppercase tracking-wider font-semibold">Mistakes</p>
                    <p className="text-6xl font-bold text-rose-400 mt-2 tabular-nums">{stats.mistakes}</p>
                </div>
            </div>

            <div className="bg-dark-surface p-6 rounded-xl border border-slate-700 mb-8">
                 <h3 className="text-lg font-semibold text-slate-200 mb-4 flex items-center gap-2">
                    <span className="text-purple-400" aria-hidden="true">✨</span> Performance Feedback
                 </h3>
                 <output className="block text-slate-300 italic">"{feedback}"</output>
            </div>

            <div
                role="status"
                aria-live="polite"
                className="mb-6 flex justify-center"
            >
                {isAuthenticated && !saved && !saveError && (
                    <p className="flex items-center gap-2 text-sm text-slate-400">
                        <Loader2 size={16} className="animate-spin" aria-hidden="true" />
                        Saving result…
                    </p>
                )}
                {isAuthenticated && saved && (
                    <p className="px-4 py-2 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 font-semibold text-sm">
                        Saved! +{xpEarned} XP
                    </p>
                )}
                {isAuthenticated && saveError && (
                    <p className="text-sm text-red-400">
                        Couldn't save this result.{' '}
                        <button onClick={retrySave} className="underline underline-offset-2 font-semibold hover:text-red-300">
                            Retry
                        </button>
                    </p>
                )}
                {!isAuthenticated && (
                    <div className="w-full max-w-xl text-center bg-dark-surface border border-slate-700 rounded-xl px-6 py-4">
                        <p className="text-sm text-slate-300 mb-3">
                            Login to save this result, earn XP and appear on the leaderboard.
                        </p>
                        <button
                            className="inline-flex items-center gap-2 px-5 py-2.5 bg-slate-700 hover:bg-slate-600 text-slate-100 rounded-lg text-sm font-semibold transition-colors"
                            onClick={login}
                        >
                            <Save size={16} aria-hidden="true" />
                            Login to Save
                        </button>
                    </div>
                )}
            </div>

            <div className="flex flex-wrap justify-center gap-3">
                <button
                    ref={restartRef}
                    onClick={onRestart}
                    className="flex items-center gap-2 px-6 py-3 bg-brand-600 hover:bg-brand-500 text-white rounded-lg font-semibold transition-all transform hover:scale-105"
                >
                    <RefreshCw size={20} aria-hidden="true" />
                    Try Again
                </button>
                <Link
                    to="/leaderboard"
                    className="flex items-center gap-2 px-6 py-3 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 rounded-lg font-semibold transition-colors"
                >
                    <Trophy size={20} aria-hidden="true" />
                    Leaderboard
                </Link>
            </div>
            <p className="mt-4 text-center text-xs text-slate-500">
                press{' '}
                <kbd className="px-1.5 py-0.5 rounded border border-slate-700 bg-slate-800 font-mono text-[11px]">
                    enter
                </kbd>{' '}
                to retry
            </p>
        </div>
    );
};

export default Results;
