import React, { useEffect } from 'react';
import { Sparkles, Trophy, X } from 'lucide-react';
import type { WeightUnit } from '../types/workout';

export interface PrCelebrationEvent {
  id: string;
  exerciseName: string;
  badges: string[];
  detail: string;
  unit: WeightUnit;
}

interface PrCelebrationToastProps {
  event: PrCelebrationEvent | null;
  onDismiss: () => void;
}

const CONFETTI_PIECES = [
  { left: '8%', color: 'bg-amber-400', delay: '0ms' },
  { left: '16%', color: 'bg-emerald-400', delay: '80ms' },
  { left: '25%', color: 'bg-sky-400', delay: '40ms' },
  { left: '34%', color: 'bg-rose-400', delay: '120ms' },
  { left: '43%', color: 'bg-yellow-300', delay: '20ms' },
  { left: '54%', color: 'bg-violet-400', delay: '100ms' },
  { left: '63%', color: 'bg-emerald-300', delay: '60ms' },
  { left: '72%', color: 'bg-amber-300', delay: '140ms' },
  { left: '81%', color: 'bg-pink-400', delay: '30ms' },
  { left: '90%', color: 'bg-cyan-400', delay: '90ms' },
];

export const PrCelebrationToast: React.FC<PrCelebrationToastProps> = ({ event, onDismiss }) => {
  useEffect(() => {
    if (!event) return;
    const id = window.setTimeout(onDismiss, 4200);
    return () => window.clearTimeout(id);
  }, [event, onDismiss]);

  if (!event) return null;

  return (
    <div
      key={event.id}
      role="status"
      aria-live="polite"
      className="fixed left-0 right-0 top-14 z-50 px-3 pointer-events-none"
    >
      <div className="relative mx-auto max-w-xl overflow-visible pointer-events-auto">
        {/* 紙吹雪パーティクル */}
        <div className="pointer-events-none absolute inset-x-0 -top-2 h-36 overflow-hidden">
          {CONFETTI_PIECES.map((piece, idx) => (
            <span
              key={idx}
              style={{ left: piece.left, animationDelay: piece.delay }}
              className={`animate-confetti absolute top-0 h-2.5 w-2 rounded-xs ${piece.color}`}
            />
          ))}
        </div>

        {/* お祝いバナー */}
        <div className="animate-pr-pop relative overflow-hidden rounded-2xl border border-amber-400/70 bg-gradient-to-r from-amber-500 via-yellow-500 to-emerald-500 p-[1.5px] shadow-2xl">
          <div className="flex items-center justify-between gap-3 rounded-[15px] bg-slate-950/95 px-4 py-3 text-white">
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-400/20 text-amber-300">
                <Trophy className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-xs font-black tracking-wider text-amber-300">
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>NEW PERSONAL RECORD!</span>
                </div>
                <div className="truncate text-sm font-bold text-white">{event.exerciseName}</div>
                <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-emerald-300">
                  {event.badges.map((badge) => (
                    <span
                      key={badge}
                      className="rounded-md bg-amber-400/20 px-1.5 py-0.5 font-bold text-amber-200"
                    >
                      {badge}
                    </span>
                  ))}
                  <span className="text-slate-300">{event.detail}</span>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={onDismiss}
              aria-label="閉じる"
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
