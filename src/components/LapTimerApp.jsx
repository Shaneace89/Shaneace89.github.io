import { useEffect, useState } from 'react';
import TrackWeather from './TrackWeather';

const STORAGE_KEY = 'motocross-lap-timer';

function createInitialTimer() {
  return {
    racerName: '',
    elapsedMs: 0,
    startedAt: null,
    lastLapElapsed: 0,
    laps: [],
  };
}

function loadTimer() {
  try {
    const savedTimer = localStorage.getItem(STORAGE_KEY);
    if (!savedTimer) return { timer: createInitialTimer(), error: '' };

    const timer = JSON.parse(savedTimer);
    const isValidTimer =
      typeof timer.racerName === 'string' &&
      Number.isFinite(timer.elapsedMs) &&
      timer.elapsedMs >= 0 &&
      (timer.lastLapElapsed === undefined ||
        (Number.isFinite(timer.lastLapElapsed) && timer.lastLapElapsed >= 0)) &&
      (timer.startedAt === null ||
        (Number.isFinite(timer.startedAt) && timer.startedAt > 0)) &&
      Array.isArray(timer.laps) &&
      timer.laps.every(
        (lap) =>
          (lap.racerName === undefined || typeof lap.racerName === 'string') &&
          Number.isFinite(lap.elapsedMs) &&
          lap.elapsedMs >= 0 &&
          Number.isFinite(lap.splitMs) &&
          lap.splitMs >= 0,
      );

    if (!isValidTimer) {
      return {
        timer: createInitialTimer(),
        error: 'Saved timer data was invalid, so a new timer was started.',
      };
    }

    return { timer, error: '' };
  } catch {
    return {
      timer: createInitialTimer(),
      error: 'Could not load the saved timer. A new timer was started.',
    };
  }
}

function getElapsedMs(timer, now) {
  return timer.elapsedMs + (timer.startedAt === null ? 0 : now - timer.startedAt);
}

function formatTime(milliseconds) {
  const totalHundredths = Math.floor(milliseconds / 10);
  const hundredths = totalHundredths % 100;
  const totalSeconds = Math.floor(totalHundredths / 100);
  const seconds = totalSeconds % 60;
  const minutes = Math.floor(totalSeconds / 60);

  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}.${String(hundredths).padStart(2, '0')}`;
}

export default function LapTimerApp() {
  const [timer, setTimer] = useState(createInitialTimer);
  const [storageError, setStorageError] = useState('');
  const [now, setNow] = useState(() => Date.now());
  const [storageLoaded, setStorageLoaded] = useState(false);
  const isRunning = timer.startedAt !== null;
  const elapsedMs = getElapsedMs(timer, now);
  const canEndRacer = isRunning || elapsedMs > 0;
  const fastestLap = timer.laps.length
    ? timer.laps.reduce((fastest, lap) =>
        lap.splitMs < fastest.splitMs ? lap : fastest,
      )
    : null;

  useEffect(() => {
    const savedState = loadTimer();
    setTimer(savedState.timer);
    setStorageError(savedState.error);
    setNow(Date.now());
    setStorageLoaded(true);
  }, []);

  useEffect(() => {
    if (!storageLoaded || !isRunning) return undefined;

    const intervalId = window.setInterval(() => setNow(Date.now()), 50);
    return () => window.clearInterval(intervalId);
  }, [storageLoaded, isRunning]);

  const updateTimer = (nextTimer) => {
    setTimer(nextTimer);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(nextTimer));
      setStorageError('');
    } catch {
      setStorageError('Could not save your timer in this browser.');
    }
  };

  const handleStartPause = () => {
    const currentTime = Date.now();
    setNow(currentTime);

    if (isRunning) {
      updateTimer({
        ...timer,
        elapsedMs: getElapsedMs(timer, currentTime),
        startedAt: null,
      });
      return;
    }

    updateTimer({ ...timer, startedAt: currentTime });
  };

  const handleLap = () => {
    const currentTime = Date.now();
    setNow(currentTime);
    const currentElapsed = getElapsedMs(timer, currentTime);
    const lastLapElapsed = timer.lastLapElapsed ?? 0;

    updateTimer({
      ...timer,
      lastLapElapsed: currentElapsed,
      laps: [
        ...timer.laps,
        {
          racerName: timer.racerName.trim(),
          elapsedMs: currentElapsed,
          splitMs: currentElapsed - lastLapElapsed,
        },
      ],
    });
  };

  const handleReset = () => {
    setNow(Date.now());
    updateTimer({
      ...createInitialTimer(),
      racerName: timer.racerName,
    });
  };

  const handleEndRacer = () => {
    const currentTime = Date.now();
    setNow(currentTime);
    const currentElapsed = getElapsedMs(timer, currentTime);
    const lastLapElapsed = timer.lastLapElapsed ?? 0;

    updateTimer({
      ...createInitialTimer(),
      racerName: timer.racerName,
      laps:
        currentElapsed > 0
          ? [
              ...timer.laps,
              {
                racerName: timer.racerName.trim(),
                elapsedMs: currentElapsed,
                splitMs: currentElapsed - lastLapElapsed,
              },
            ]
          : timer.laps,
    });
  };

  return (
    <main className="px-6 pb-16 pt-8 text-gray-200">
      <section className="mx-auto max-w-2xl overflow-hidden rounded-lg border border-white/10 bg-slate-800/95 shadow-2xl">
        <header className="border-b border-white/10 px-6 py-6">
          <h1 className="font-[Raleway] text-2xl font-bold uppercase tracking-widest text-white">
            Motocross Lap Timer
          </h1>
          <p className="mt-2 text-sm text-gray-400">
            Your timer and laps are saved on this device.
          </p>
        </header>

        <div className="space-y-4 p-6">
          <div>
            <label
              htmlFor="racer-name"
              className="mb-2 block font-[Raleway] text-xs font-bold uppercase tracking-widest text-gray-300"
            >
              Racer&apos;s name
            </label>
            <input
              id="racer-name"
              type="text"
              placeholder="e.g. Ace"
              value={timer.racerName}
              onChange={(event) =>
                updateTimer({
                  ...timer,
                  racerName: event.target.value,
                })
              }
              className="w-full rounded-lg border border-white/10 bg-slate-950/60 px-3 py-3 text-sm text-white placeholder-gray-500 focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-400/30"
            />
          </div>

          <TrackWeather />

          <section
            className="rounded-lg border border-white/10 bg-slate-950 px-4 py-5 text-center text-white shadow-inner sm:py-6"
            aria-label="Lap timer"
          >
            <p className="font-[Raleway] text-sm font-bold uppercase tracking-widest text-gray-300">
              {timer.racerName.trim() || 'Ready to ride'}
            </p>
            <p className="mt-2 font-mono text-5xl font-bold tabular-nums tracking-tight sm:text-6xl">
              {formatTime(elapsedMs)}
            </p>
            <p className="mt-2 font-[Raleway] text-xs font-bold uppercase tracking-widest text-indigo-300">
              {isRunning ? 'Timer running' : 'Timer paused'}
            </p>
          </section>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <button
              type="button"
              onClick={handleStartPause}
              className={`rounded-lg px-3 py-3 text-sm font-bold text-white transition ${
                isRunning
                  ? 'bg-amber-600 hover:bg-amber-500'
                  : 'border border-indigo-400/40 bg-indigo-600 hover:bg-indigo-500'
              }`}
            >
              {isRunning ? 'Pause' : 'Start'}
            </button>
            <button
              type="button"
              onClick={handleLap}
              disabled={!isRunning}
              className="rounded-lg border border-sky-400/40 bg-sky-700 px-3 py-3 text-sm font-bold text-white transition hover:bg-sky-600 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Lap
            </button>
            <button
              type="button"
              onClick={handleEndRacer}
              disabled={!canEndRacer}
              className="rounded-lg border border-indigo-400/40 bg-indigo-700 px-3 py-3 text-sm font-bold text-white transition hover:bg-indigo-600 disabled:cursor-not-allowed disabled:opacity-40"
            >
              End Racer
            </button>
            <button
              type="button"
              onClick={handleReset}
              disabled={elapsedMs === 0 && timer.laps.length === 0 && !isRunning}
              className="rounded-lg border border-white/10 bg-slate-700 px-3 py-3 text-sm font-bold text-gray-200 transition hover:bg-slate-600 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Reset
            </button>
          </div>

          {storageError && (
            <p role="alert" className="rounded-lg border border-amber-400/30 bg-amber-400/10 p-3 text-sm text-amber-200">
              {storageError}
            </p>
          )}

          <section aria-labelledby="laps-heading">
            <div className="mb-2 flex items-center justify-between border-b border-white/10 pb-2">
              <h2 id="laps-heading" className="font-[Raleway] text-sm font-bold uppercase tracking-widest text-white">
                Lap times
              </h2>
              <span className="text-xs text-gray-400">{timer.laps.length} laps</span>
            </div>
            {timer.laps.length === 0 ? (
              <p className="py-3 text-sm text-gray-400">
                Start the timer, then tap Lap to record a lap.
              </p>
            ) : (
              <div>
                <div className="grid grid-cols-[minmax(0,1fr)_88px_88px] gap-2 border-b border-white/10 pb-1.5 font-[Raleway] text-[10px] font-bold uppercase tracking-widest text-gray-500 sm:grid-cols-[minmax(0,1fr)_110px_110px]">
                  <span>Racer / lap</span>
                  <span className="text-right">Split</span>
                  <span className="text-right">Total</span>
                </div>
                <ol className="max-h-64 divide-y divide-white/5 overflow-y-auto">
                  {timer.laps
                    .map((lap, index) => ({ ...lap, number: index + 1 }))
                    .reverse()
                    .map((lap) => {
                      const isFastest = lap.splitMs === fastestLap?.splitMs;
                      return (
                        <li
                          key={lap.number}
                          className="grid grid-cols-[minmax(0,1fr)_88px_88px] items-center gap-2 py-2 text-sm sm:grid-cols-[minmax(0,1fr)_110px_110px]"
                        >
                          <span className="min-w-0 truncate font-semibold text-gray-200">
                            {lap.racerName || timer.racerName.trim() || 'Racer'}
                            <span className="ml-1 text-gray-500">· Lap {lap.number}</span>
                            {isFastest && (
                              <span className="ml-2 hidden rounded-full border border-emerald-400/30 bg-emerald-400/10 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-emerald-300 sm:inline-flex">
                                Fastest
                              </span>
                            )}
                          </span>
                          <span
                            className={`text-right font-mono tabular-nums ${
                              isFastest ? 'font-bold text-emerald-300' : 'text-gray-400'
                            }`}
                          >
                            {formatTime(lap.splitMs)}
                          </span>
                          <span className="text-right font-mono font-bold tabular-nums text-white">
                            {formatTime(lap.elapsedMs)}
                          </span>
                        </li>
                      );
                    })}
                </ol>
              </div>
            )}
          </section>
        </div>
      </section>
    </main>
  );
}
