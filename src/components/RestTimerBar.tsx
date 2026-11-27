import React, { useState } from 'react';
import { ChevronDown, ChevronUp, Pause, Play, RotateCcw, Timer } from 'lucide-react';
import type { RestTimerState } from '../hooks/useRestTimer';
import { formatSeconds } from '../utils/dateUtils';

interface RestTimerBarProps {
  timer: RestTimerState;
}

const PRESETS = [60, 90, 120, 180];

export const RestTimerBar: React.FC<RestTimerBarProps> = ({ timer }) => {
  const [expanded, setExpanded] = useState(false);

  const isRunning = timer.status === 'running';
  const isPaused = timer.status === 'paused';
  const isFinished = timer.status === 'finished';
  const isActive = isRunning || isPaused || isFinished;
  const isConfiguring = timer.status === 'idle' || isFinished;

  const progressPct =
    timer.totalSeconds > 0
      ? Math.min(100, Math.max(0, (timer.remainingMs / (timer.totalSeconds * 1000)) * 100))
      : 0;

  return (
    <div className="fixed bottom-[64px] left-0 right-0 z-30 px-3 pb-2 pointer-events-none">
      <div className="mx-auto max-w-xl pointer-events-auto">
        <div
          className={`overflow-hidden rounded-2xl border shadow-lg transition-colors ${
            isFinished
              ? 'border-emerald-500 bg-emerald-950/95 text-emerald-100'
              : 'border-slate-200 bg-white/95 text-slate-900 dark:border-slate-700/80 dark:bg-slate-900/95 dark:text-slate-100'
          } backdrop-blur`}
        >
          {/* 進捗バー */}
          {isActive && (
            <div className="h-1 w-full bg-slate-200 dark:bg-slate-800">
              <div
                className={`h-full transition-all duration-150 ${
                  isFinished ? 'bg-emerald-400' : 'bg-emerald-500'
                }`}
                style={{ width: `${progressPct}%` }}
              />
            </div>
          )}

          <div className="flex items-center justify-between gap-2 px-3 py-2">
            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              className="flex items-center gap-2 text-left"
            >
              <Timer
                className={`h-4 w-4 ${
                  isRunning
                    ? 'text-emerald-500 animate-pulse'
                    : isFinished
                      ? 'text-emerald-300'
                      : 'text-slate-400'
                }`}
              />
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {isFinished ? '休憩終了！' : '休憩タイマー'}
              </span>
              <span className="font-mono text-lg font-bold tabular-nums">
                {formatSeconds(isConfiguring ? timer.totalSeconds : timer.remainingSeconds)}
              </span>
              {expanded ? (
                <ChevronDown className="h-4 w-4 text-slate-400" />
              ) : (
                <ChevronUp className="h-4 w-4 text-slate-400" />
              )}
            </button>

            <div className="flex items-center gap-1.5">
              {/* タイマー設定時のみ -10s / +10s を表示（起動中の ±15s は廃止） */}
              {isConfiguring && (
                <>
                  <button
                    type="button"
                    aria-label="10秒減らす"
                    onClick={() => timer.adjust(-10)}
                    className="rounded-lg bg-slate-100 px-2 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                  >
                    -10s
                  </button>
                  <button
                    type="button"
                    aria-label="10秒増やす"
                    onClick={() => timer.adjust(10)}
                    className="rounded-lg bg-slate-100 px-2 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                  >
                    +10s
                  </button>
                </>
              )}

              {isRunning ? (
                <button
                  type="button"
                  onClick={timer.pause}
                  aria-label="一時停止"
                  className="rounded-xl bg-amber-500/20 p-2 text-amber-600 hover:bg-amber-500/30 dark:text-amber-400"
                >
                  <Pause className="h-4 w-4" />
                </button>
              ) : isPaused ? (
                <button
                  type="button"
                  onClick={timer.resume}
                  aria-label="再開"
                  className="rounded-xl bg-emerald-500 p-2 text-white hover:bg-emerald-600"
                >
                  <Play className="h-4 w-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => timer.start(timer.totalSeconds)}
                  aria-label="タイマー開始"
                  className="rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
                >
                  開始
                </button>
              )}

              {isActive && (
                <button
                  type="button"
                  onClick={timer.reset}
                  aria-label="リセット"
                  className="rounded-xl bg-slate-100 p-2 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"
                >
                  <RotateCcw className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>

          {expanded && (
            <div className="flex items-center justify-between gap-2 border-t border-slate-200 px-3 py-2 dark:border-slate-800">
              <span className="text-xs text-slate-500 dark:text-slate-400">クイック開始</span>
              <div className="flex gap-1.5">
                {PRESETS.map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    onClick={() => timer.start(sec)}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold hover:border-emerald-500 hover:text-emerald-600 dark:border-slate-700 dark:bg-slate-800 dark:hover:border-emerald-500 dark:hover:text-emerald-400"
                  >
                    {sec >= 60 ? `${sec / 60}分` : `${sec}秒`}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
