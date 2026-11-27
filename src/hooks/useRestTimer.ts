import { useCallback, useEffect, useRef, useState } from 'react';
import { playCountdownBeep, playFinishSignal, unlockAudio } from '../utils/sound';
import { computeRemainingMs, msToDisplaySeconds } from '../utils/timerLogic';

export interface RestTimerState {
  status: 'idle' | 'running' | 'paused' | 'finished';
  totalSeconds: number;
  remainingSeconds: number;
  remainingMs: number;
  start: (seconds?: number) => void;
  pause: () => void;
  resume: () => void;
  reset: () => void;
  adjust: (deltaSeconds: number) => void;
}

export function useRestTimer(options: {
  defaultSeconds: number;
  soundEnabled: boolean;
  vibrationEnabled: boolean;
}): RestTimerState {
  const [status, setStatus] = useState<'idle' | 'running' | 'paused' | 'finished'>('idle');
  const [totalSeconds, setTotalSeconds] = useState(options.defaultSeconds);
  const [remainingMs, setRemainingMs] = useState(options.defaultSeconds * 1000);

  const endTimeRef = useRef<number>(0);
  const lastBeepSecRef = useRef<number | null>(null);
  const totalSecondsRef = useRef(totalSeconds);
  totalSecondsRef.current = totalSeconds;
  const optionsRef = useRef(options);
  optionsRef.current = options;

  // 待機中に設定画面のデフォルト秒数が変わったら同期
  useEffect(() => {
    if (status === 'idle') {
      setTotalSeconds(options.defaultSeconds);
      setRemainingMs(options.defaultSeconds * 1000);
    }
  }, [options.defaultSeconds, status]);

  const start = useCallback((seconds?: number) => {
    unlockAudio();
    const targetSec = Math.max(10, seconds ?? totalSecondsRef.current);
    const ms = targetSec * 1000;
    setTotalSeconds(targetSec);
    setRemainingMs(ms);
    endTimeRef.current = Date.now() + ms;
    lastBeepSecRef.current = null;
    setStatus('running');
  }, []);

  const pause = useCallback(() => {
    if (status !== 'running') return;
    const rem = computeRemainingMs(endTimeRef.current, Date.now());
    setRemainingMs(rem);
    setStatus('paused');
  }, [status]);

  const resume = useCallback(() => {
    if (status !== 'paused') return;
    unlockAudio();
    endTimeRef.current = Date.now() + remainingMs;
    setStatus('running');
  }, [status, remainingMs]);

  const reset = useCallback(() => {
    setStatus('idle');
    setTotalSeconds(optionsRef.current.defaultSeconds);
    setRemainingMs(optionsRef.current.defaultSeconds * 1000);
    lastBeepSecRef.current = null;
  }, []);

  const adjust = useCallback(
    (deltaSeconds: number) => {
      if (status === 'idle' || status === 'finished') {
        const nextSec = Math.max(10, Math.min(600, totalSeconds + deltaSeconds));
        setStatus('idle');
        setTotalSeconds(nextSec);
        setRemainingMs(nextSec * 1000);
        return;
      }
      const deltaMs = deltaSeconds * 1000;
      if (status === 'running') {
        const currentRem = computeRemainingMs(endTimeRef.current, Date.now());
        const nextRem = Math.max(1000, currentRem + deltaMs);
        endTimeRef.current = Date.now() + nextRem;
        setRemainingMs(nextRem);
        setTotalSeconds((prev) => Math.max(prev, Math.ceil(nextRem / 1000)));
      } else if (status === 'paused') {
        const nextRem = Math.max(1000, remainingMs + deltaMs);
        setRemainingMs(nextRem);
        setTotalSeconds((prev) => Math.max(prev, Math.ceil(nextRem / 1000)));
      }
    },
    [status, remainingMs, totalSeconds],
  );

  useEffect(() => {
    if (status !== 'running') return;

    const tick = () => {
      const rem = computeRemainingMs(endTimeRef.current, Date.now());
      setRemainingMs(rem);
      const sec = msToDisplaySeconds(rem);

      if (rem <= 0) {
        setStatus('finished');
        playFinishSignal(optionsRef.current.soundEnabled, optionsRef.current.vibrationEnabled);
        return;
      }

      if (sec <= 3 && sec >= 1 && lastBeepSecRef.current !== sec) {
        lastBeepSecRef.current = sec;
        playCountdownBeep(optionsRef.current.soundEnabled, optionsRef.current.vibrationEnabled);
      }
    };

    tick();
    const id = window.setInterval(tick, 150);
    return () => window.clearInterval(id);
  }, [status]);

  return {
    status,
    totalSeconds,
    remainingSeconds: msToDisplaySeconds(remainingMs),
    remainingMs,
    start,
    pause,
    resume,
    reset,
    adjust,
  };
}
