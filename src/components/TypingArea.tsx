import React, { useState, useEffect, useRef, useCallback } from 'react';
import { GameMode, CodingLanguage } from '../types';
import { fetchCodeSnippet, OFFLINE_SNIPPETS } from '../services/geminiService';
import { Loader2, RefreshCw, WifiOff } from 'lucide-react';
import { calculateWPM, calculateAccuracy } from '../utils/gameUtils';

interface TypingAreaProps {
  language: CodingLanguage;
  duration: GameMode;
  onFinish: (stats: {
    correctChars: number;
    mistakes: number;
    totalChars: number;
    timeElapsed: number;
    language: string;
  }) => void;
}

const TypingArea: React.FC<TypingAreaProps> = ({
  language,
  duration,
  onFinish,
}) => {
  const [codeSnippet, setCodeSnippet] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [offline, setOffline] = useState(false);
  const [input, setInput] = useState('');
  const [startTime, setStartTime] = useState<number | null>(null);
  const [timeLeft, setTimeLeft] = useState<number>(duration);
  const [isActive, setIsActive] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  const [mistakes, setMistakes] = useState(0);

  const [totalCorrect, setTotalCorrect] = useState(0);
  const [totalTyped, setTotalTyped] = useState(0);

  const inputRef = useRef<HTMLTextAreaElement>(null);
  const codeContainerRef = useRef<HTMLDivElement>(null);
  const hasFinished = useRef(false);
  const tabHeld = useRef(false);
  const pendingCaret = useRef<number | null>(null);

  // Refs to prevent stale state in timer
  const inputValueRef = useRef(input);
  const totalCorrectRef = useRef(totalCorrect);
  const totalTypedRef = useRef(totalTyped);
  const mistakesRef = useRef(mistakes);
  const codeSnippetRef = useRef(codeSnippet);
  const startTimeRef = useRef(startTime);

  // Sync refs with state
  useEffect(() => {
    inputValueRef.current = input;
    totalCorrectRef.current = totalCorrect;
    totalTypedRef.current = totalTyped;
    mistakesRef.current = mistakes;
    codeSnippetRef.current = codeSnippet;
    startTimeRef.current = startTime;
  });

  const focusInput = useCallback(() => {
    inputRef.current?.focus();
  }, []);

  const calculateCorrectChars = (typed: string, target: string) => {
    let correct = 0;
    for (let i = 0; i < typed.length; i++) {
      if (typed[i] === target[i]) correct++;
    }
    return correct;
  };

  // =========================
  // Load Snippet / Restart
  // =========================
  const loadSnippet = useCallback(async () => {
    setIsLoading(true);
    setInput('');
    setStartTime(null);
    setTimeLeft(duration);
    setIsActive(false);
    setMistakes(0);
    setTotalCorrect(0);
    setTotalTyped(0);
    hasFinished.current = false;

    try {
      const response = await fetchCodeSnippet(language);
      setCodeSnippet(response.code);
      // Backend returns a placeholder when its DB is empty — treat as offline mode.
      setOffline(response.source === 'fallback' || response.code.includes('Database empty'));
    } catch {
      // Graceful degradation: practice continues with a built-in snippet.
      setCodeSnippet(OFFLINE_SNIPPETS[language]);
      setOffline(true);
    } finally {
      setIsLoading(false);
      setTimeout(focusInput, 50);
    }
  }, [language, duration, focusInput]);

  useEffect(() => {
    loadSnippet();
  }, [loadSnippet]);

  // =========================
  // Load Next Snippet (never dead-ends: replays current snippet offline)
  // =========================
  const loadNextSnippet = useCallback(async () => {
    try {
      const response = await fetchCodeSnippet(language);
      setCodeSnippet(response.code);
      if (response.source === 'fallback') setOffline(true);
    } catch {
      setOffline(true);
      // Keep the current snippet so typing can continue.
    }
    setInput('');
    setTimeout(focusInput, 30);
  }, [language, focusInput]);

  // =========================
  // Finish Test (Stable)
  // =========================
  const finishTest = useCallback(() => {
    if (hasFinished.current) return;
    hasFinished.current = true;

    const currentCorrect = calculateCorrectChars(
      inputValueRef.current,
      codeSnippetRef.current
    );

    const finalCorrect =
      totalCorrectRef.current + currentCorrect;

    const finalTyped =
      totalTypedRef.current + inputValueRef.current.length;

    const elapsed =
      startTimeRef.current
        ? Math.round((Date.now() - startTimeRef.current) / 1000)
        : 0;

    onFinish({
      correctChars: finalCorrect,
      mistakes: mistakesRef.current,
      totalChars: finalTyped,
      timeElapsed: elapsed,
      language,
    });

    setIsActive(false);
    setTimeLeft(0);
  }, [language, onFinish]);

  // =========================
  // Stable Timer (No Pausing)
  // =========================
  useEffect(() => {
    if (!isActive) return;

    const interval = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          finishTest();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [isActive, finishTest]);

  // =========================
  // Global focus recovery: printable keys refocus the test
  // (ignores real inputs/buttons so shortcuts never hijack them)
  // =========================
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (
        t &&
        (t.tagName === 'INPUT' ||
          t.tagName === 'TEXTAREA' ||
          t.tagName === 'BUTTON' ||
          t.isContentEditable)
      ) {
        return;
      }
      if (e.key.length === 1 && !e.metaKey && !e.ctrlKey && !e.altKey) {
        focusInput();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [focusInput]);

  // =========================
  // Input Handler
  // =========================
  const handleInputChange = (
    e: React.ChangeEvent<HTMLTextAreaElement>
  ) => {
    if (timeLeft === 0) return;

    const val = e.target.value;

    if (!isActive && val.length > 0) {
      setIsActive(true);
      setStartTime(Date.now());
    }

    if (val.length > input.length) {
      const idx = val.length - 1;
      if (val[idx] !== codeSnippet[idx]) {
        setMistakes((prev) => prev + 1);
      }
    }

    if (val.length <= codeSnippet.length) {
      setInput(val);
    }

    if (val.length === codeSnippet.length && codeSnippet.length > 0) {
      const correct = calculateCorrectChars(val, codeSnippet);

      setTotalCorrect((prev) => prev + correct);
      setTotalTyped((prev) => prev + val.length);

      loadNextSnippet();
    }
  };

  // =========================
  // Keyboard: Tab inserts indent (never steals focus),
  // Tab+Enter restarts, Esc unfocuses.
  // =========================
  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Tab') {
      e.preventDefault();
      tabHeld.current = true;
      const ta = e.currentTarget;
      const start = ta.selectionStart ?? input.length;
      const end = ta.selectionEnd ?? input.length;
      const target = codeSnippetRef.current;
      if (start >= target.length) return;

      // Insert the exact whitespace the snippet expects (auto-indent),
      // falling back to two spaces.
      let indent = '';
      let i = start;
      while (target[i] === ' ' || target[i] === '\t') {
        indent += target[i];
        i++;
      }
      if (!indent) indent = '  ';

      let extra = 0;
      for (let k = 0; k < indent.length; k++) {
        if (indent[k] !== target[start + k]) extra++;
      }
      if (extra) setMistakes((prev) => prev + extra);

      if (!isActive) {
        setIsActive(true);
        setStartTime(Date.now());
      }
      const next = (input.slice(0, start) + indent + input.slice(end)).slice(
        0,
        target.length
      );
      setInput(next);
      pendingCaret.current = Math.min(start + indent.length, target.length);

      if (next.length === target.length && target.length > 0) {
        const correct = calculateCorrectChars(next, target);
        setTotalCorrect((prev) => prev + correct);
        setTotalTyped((prev) => prev + next.length);
        loadNextSnippet();
      }
      return;
    }
    if (e.key === 'Enter' && tabHeld.current) {
      e.preventDefault();
      loadSnippet();
      return;
    }
    if (e.key === 'Escape') {
      e.currentTarget.blur();
    }
  };

  const handleKeyUp = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Tab') tabHeld.current = false;
  };

  // Restore caret after programmatic Tab inserts.
  useEffect(() => {
    if (pendingCaret.current !== null && inputRef.current) {
      inputRef.current.setSelectionRange(
        pendingCaret.current,
        pendingCaret.current
      );
      pendingCaret.current = null;
    }
  }, [input]);

  // =========================
  // Auto Scroll Caret (instant, both directions)
  // =========================
  useEffect(() => {
    const cursor = document.getElementById('caret');
    const container = codeContainerRef.current;
    if (cursor && container) {
      const cursorTop = cursor.offsetTop;
      const scrollTop = container.scrollTop;
      const containerHeight = container.clientHeight;
      if (cursorTop < scrollTop + 40) {
        container.scrollTop = cursorTop - 40;
      } else if (cursorTop > scrollTop + containerHeight - 60) {
        container.scrollTop = cursorTop - containerHeight / 2;
      }
    }
  }, [input]);

  // Live stats (fixed-width numbers so the header never shifts layout).
  const elapsedSecs = startTime ? Math.max((Date.now() - startTime) / 1000, 1) : 0;
  const currentCorrect = codeSnippet
    ? calculateCorrectChars(input, codeSnippet)
    : 0;
  const liveWpm = isActive
    ? calculateWPM(totalCorrect + currentCorrect, elapsedSecs)
    : 0;
  const liveAcc = calculateAccuracy(
    totalCorrect + currentCorrect,
    totalTyped + input.length
  );
  const progress = codeSnippet.length
    ? Math.min((input.length / codeSnippet.length) * 100, 100)
    : 0;

  const renderCode = () => {
    return codeSnippet.split('').map((char, index) => {
      let className = 'text-slate-500';

      if (index < input.length) {
        className =
          input[index] === char
            ? 'text-brand-400'
            : 'text-red-400 bg-red-500/15 rounded-[3px]';
      } else if (index === input.length) {
        className = 'text-slate-200 bg-slate-700/60 rounded-[3px]';
      }

      return (
        <span key={index} className={`${className} relative`}>
          {index === input.length && (
            <span
              id="caret"
              aria-hidden="true"
              className="absolute left-0 top-0 w-0.5 h-full min-h-6 bg-yellow-400 animate-cursor-blink"
            />
          )}
          {char}
        </span>
      );
    });
  };

  return (
    <div className="w-full max-w-4xl mx-auto flex flex-col gap-4">
      <div
        className="flex flex-wrap justify-between items-center gap-3 bg-dark-surface p-4 rounded-xl border border-slate-700 shadow-sm"
        role="status"
        aria-label={`Time left ${timeLeft} seconds, ${liveWpm} words per minute, ${liveAcc} percent accuracy`}
      >
        <div className="flex items-center gap-4 md:gap-5 font-mono text-sm text-slate-400">
          <span>
            time{' '}
            <strong className="text-2xl text-brand-400 tabular-nums inline-block min-w-[3ch] text-right">
              {timeLeft}s
            </strong>
          </span>
          <span aria-hidden="true">
            wpm{' '}
            <strong className="text-2xl text-slate-200 tabular-nums inline-block min-w-[3ch] text-right">
              {liveWpm}
            </strong>
          </span>
          <span aria-hidden="true">
            acc{' '}
            <strong className="text-2xl text-emerald-400 tabular-nums inline-block min-w-[4ch] text-right">
              {liveAcc}%
            </strong>
          </span>
        </div>

        <div className="flex gap-2">
          <button
            onClick={finishTest}
            disabled={isLoading || timeLeft === 0}
            className="px-4 py-2 bg-red-600 hover:bg-red-500 disabled:opacity-40 disabled:cursor-not-allowed text-white rounded-lg text-sm font-medium transition-colors"
          >
            End Test
          </button>

          <button
            onClick={loadSnippet}
            disabled={isLoading}
            title="Restart test (Tab + Enter)"
            aria-label="Restart test"
            className="p-2 rounded-full hover:bg-slate-700 disabled:opacity-40 text-slate-400 hover:text-slate-200 transition-colors"
          >
            <RefreshCw size={20} />
          </button>
        </div>
      </div>

      <div
        className="h-1 rounded-full bg-slate-800 overflow-hidden"
        aria-hidden="true"
      >
        <div
          className="h-full bg-brand-500 transition-[width] duration-150"
          style={{ width: `${progress}%` }}
        />
      </div>

      {offline && !isLoading && (
        <div
          role="status"
          className="flex flex-wrap items-center gap-2 text-sm text-amber-300 bg-amber-500/10 border border-amber-500/20 rounded-lg px-4 py-2"
        >
          <WifiOff size={16} aria-hidden="true" />
          <span>Offline practice mode — your result still counts locally.</span>
          <button
            onClick={loadSnippet}
            className="underline underline-offset-2 hover:text-amber-200 font-medium"
          >
            Retry connection
          </button>
        </div>
      )}

      <div
        onClick={focusInput}
        className="relative min-h-[320px] md:min-h-[400px] bg-dark-bg rounded-xl p-6 md:p-8 border border-slate-700 shadow-inner cursor-text overflow-hidden"
      >
        {isLoading ? (
          <div
            className="absolute inset-0 p-8 space-y-3"
            aria-busy="true"
            aria-label={`Loading ${language} snippet`}
          >
            <span className="sr-only">Loading {language} snippet…</span>
            {[90, 70, 80, 55, 75].map((w, i) => (
              <div
                key={i}
                aria-hidden="true"
                className="h-5 rounded bg-slate-800 animate-pulse"
                style={{ width: `${w}%` }}
              />
            ))}
          </div>
        ) : (
          <div
            ref={codeContainerRef}
            className="h-[300px] md:h-[360px] overflow-y-auto whitespace-pre-wrap leading-8 font-mono text-lg md:text-xl relative"
          >
            {renderCode()}
          </div>
        )}

        {!isFocused && !isLoading && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-dark-bg/60 rounded-xl">
            <p className="px-4 py-2 rounded-lg bg-slate-800/90 border border-slate-700 text-sm text-slate-200 font-medium">
              Click here or start typing to focus
            </p>
          </div>
        )}

        <textarea
          ref={inputRef}
          className="absolute inset-0 w-full h-full resize-none opacity-0 outline-none cursor-text"
          value={input}
          onChange={handleInputChange}
          onKeyDown={handleKeyDown}
          onKeyUp={handleKeyUp}
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
          onPaste={(e) => e.preventDefault()}
          aria-label={`Type the ${language} code snippet. Paste is disabled.`}
          aria-describedby="typing-hint"
          autoCapitalize="none"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
        />
      </div>

      <p
        id="typing-hint"
        className="text-center text-xs text-slate-500 flex flex-wrap items-center justify-center gap-x-3 gap-y-1"
      >
        <span>
          <kbd className="px-1.5 py-0.5 rounded border border-slate-700 bg-slate-800 font-mono text-[11px]">
            tab
          </kbd>{' '}
          +{' '}
          <kbd className="px-1.5 py-0.5 rounded border border-slate-700 bg-slate-800 font-mono text-[11px]">
            enter
          </kbd>{' '}
          restart
        </span>
        <span>
          <kbd className="px-1.5 py-0.5 rounded border border-slate-700 bg-slate-800 font-mono text-[11px]">
            esc
          </kbd>{' '}
          unfocus
        </span>
        <span>
          mistakes:{' '}
          <strong aria-live="polite" className="text-slate-300 tabular-nums">
            {mistakes}
          </strong>
        </span>
      </p>
    </div>
  );
};

export default TypingArea;
