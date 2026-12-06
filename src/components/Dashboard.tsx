import React, { useState } from 'react';
import { CodingLanguage, GameMode } from '../types';
import TypingArea from './TypingArea';
import Results from './Results';
import { Play, Clock, Code2, LogIn } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

const Dashboard: React.FC = () => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [showResults, setShowResults] = useState(false);

  const [selectedLang, setSelectedLang] = useState<CodingLanguage>(CodingLanguage.JAVASCRIPT);
  const [selectedTime, setSelectedTime] = useState<GameMode>(GameMode.TIME_60);

  const [lastStats, setLastStats] = useState<any>(null);
  const { isAuthenticated, login, loading: authLoading } = useAuth();

  const startTest = () => {
    setIsPlaying(true);
    setShowResults(false);
  };

  const handleFinish = (stats: any) => {
    setLastStats(stats);
    setIsPlaying(false);
    setShowResults(true);
  };

  const handleRestart = () => {
    setShowResults(false);
    setIsPlaying(true);
  };

  if (showResults && lastStats) {
      return <Results stats={lastStats} onRestart={handleRestart} />;
  }

  if (isPlaying) {
      return <TypingArea language={selectedLang} duration={selectedTime} onFinish={handleFinish} />;
  }

  return (
    <div className="max-w-3xl mx-auto text-center py-12 animate-fade-in">
        <div className="mb-8">
            <h1 className="text-4xl md:text-5xl font-extrabold text-white mb-4">
                Master the Art of <span className="bg-clip-text text-transparent bg-gradient-to-r from-brand-400 to-purple-500">Code Typing</span>
            </h1>
            <p className="text-slate-400 text-lg max-w-xl mx-auto">
                Improve your programming speed and accuracy with real code snippets.
            </p>
        </div>

        {!authLoading && !isAuthenticated && (
            <div role="note" className="mb-6 flex flex-wrap items-center justify-center gap-2 text-sm text-slate-300 bg-dark-surface border border-slate-700 rounded-xl px-5 py-3">
                <span>You’re practicing as a guest — progress won’t be saved.</span>
                <button
                    onClick={login}
                    className="inline-flex items-center gap-1.5 font-semibold text-brand-400 hover:text-brand-500 underline underline-offset-2"
                >
                    <LogIn size={15} aria-hidden="true" />
                    Login to earn XP & compete
                </button>
            </div>
        )}

        <div className="bg-dark-surface p-8 rounded-2xl border border-slate-700 shadow-xl">
            {/* Language Selector */}
            <fieldset className="mb-8">
                <legend className="flex items-center justify-center gap-2 text-slate-300 font-semibold mb-4 mx-auto">
                    <Code2 size={18} aria-hidden="true" /> Select Language
                </legend>
                <div className="flex flex-wrap justify-center gap-3" role="group" aria-label="Programming language">
                    {Object.values(CodingLanguage).map((lang) => (
                        <button
                            key={lang}
                            onClick={() => setSelectedLang(lang)}
                            aria-pressed={selectedLang === lang}
                            className={`px-4 py-2 rounded-lg text-sm font-medium transition-all border ${
                                selectedLang === lang
                                ? 'bg-brand-500/10 border-brand-500 text-brand-400 shadow-[0_0_15px_rgba(14,165,233,0.3)]'
                                : 'bg-slate-800 border-slate-700 text-slate-400 hover:bg-slate-700 hover:border-slate-600'
                            }`}
                        >
                            {lang}
                        </button>
                    ))}
                </div>
            </fieldset>

            {/* Time Selector */}
            <fieldset className="mb-8">
                 <legend className="flex items-center justify-center gap-2 text-slate-300 font-semibold mb-4 mx-auto">
                    <Clock size={18} aria-hidden="true" /> Duration
                </legend>
                <div className="flex justify-center gap-3" role="group" aria-label="Test duration">
                    {[30, 60, 120].map((time) => (
                        <button
                            key={time}
                            onClick={() => setSelectedTime(time as GameMode)}
                            aria-pressed={selectedTime === time}
                             className={`px-4 py-2 rounded-lg text-sm font-medium transition-all border ${
                                selectedTime === time
                                ? 'bg-brand-500/10 border-brand-500 text-brand-400'
                                : 'bg-slate-800 border-slate-700 text-slate-400 hover:bg-slate-700 hover:border-slate-600'
                            }`}
                        >
                            {time}s
                        </button>
                    ))}
                </div>
            </fieldset>

            <button
                onClick={startTest}
                className="w-full md:w-auto px-10 py-4 bg-gradient-to-r from-brand-600 to-brand-500 hover:from-brand-500 hover:to-brand-400 text-white font-bold rounded-xl shadow-lg transform transition hover:scale-[1.02] active:scale-[0.98] flex items-center justify-center gap-3 mx-auto"
            >
                <Play fill="currentColor" size={20} aria-hidden="true" />
                Start Typing Test
            </button>

            <p className="mt-5 text-xs text-slate-500">
                tip: click the code then just type —{' '}
                <kbd className="px-1.5 py-0.5 rounded border border-slate-700 bg-slate-800 font-mono text-[11px]">tab</kbd>
                {' '}+{' '}
                <kbd className="px-1.5 py-0.5 rounded border border-slate-700 bg-slate-800 font-mono text-[11px]">enter</kbd>{' '}
                restarts mid-test
            </p>
        </div>
    </div>
  );
};

export default Dashboard;
