import { useCallback, useEffect, useRef, useState } from 'react';
import type { EmomPlan, EmomRoundRecord } from '../types/workout';
import {
  playCountdownBeep,
  playFinishSignal,
  playStartSignal,
  unlockAudio,
} from '../utils/sound';
import {
  buildInitialEmomRounds,
  computeEmomProgress,
  msToDisplaySeconds,
} from '../utils/timerLogic';

export type EmomPhase = 'setup' | 'countdown' | 'running' | 'paused' | 'finished';

export interface EmomTimerController {
  phase: EmomPhase;
  plan: EmomPlan | null;
  countdownSeconds: number;
  currentRound: number;
  roundRemainingSeconds: number;
  roundRemainingMs: number;
  roundElapsedSeconds: number;
  totalRemainingSeconds: number;
  rounds: EmomRoundRecord[];
  startedAt: string | null;
  startSession: (plan: EmomPlan) => void;
  pauseSession: () => void;
  resumeSession: () => void;
  finishEarly: () => void;
  resetToSetup: () => void;
  markCurrentRoundDone: () => void;
  updateRoundRecord: (
    roundNumber: number,
    patch: Partial<Pick<EmomRoundRecord, 'weight' | 'reps' | 'completed'>>,
  ) => void;
}

const PRE_COUNTDOWN_SECONDS = 3;

export function useEmomTimer(options: {
  soundEnabled: boolean;
  vibrationEnabled: boolean;
}): EmomTimerController {
  const [phase, setPhase] = useState<EmomPhase>('setup');
  const [plan, setPlan] = useState<EmomPlan | null>(null);
  const [countdownSeconds, setCountdownSeconds] = useState(PRE_COUNTDOWN_SECONDS);
  const [currentRound, setCurrentRound] = useState(1);
  const [roundRemainingMs, setRoundRemainingMs] = useState(0);
  const [roundElapsedSeconds, setRoundElapsedSeconds] = useState(0);
  const [totalRemainingMs, setTotalRemainingMs] = useState(0);
  const [rounds, setRounds] = useState<EmomRoundRecord[]>([]);
  const [startedAt, setStartedAt] = useState<string | null>(null);

  const countdownEndMsRef = useRef(0);
  const sessionStartMsRef = useRef(0);
  const pauseStartedMsRef = useRef(0);
  const lastRoundRef = useRef(1);
  const lastBeepKeyRef = useRef('');
  const optionsRef = useRef(options);
  optionsRef.current = options;

  const startSession = useCallback((nextPlan: EmomPlan) => {
    unlockAudio();
    const initialRounds = buildInitialEmomRounds(nextPlan);
    setPlan(nextPlan);
    setRounds(initialRounds);
    setCurrentRound(1);
    setRoundRemainingMs(nextPlan.intervalSeconds * 1000);
    setRoundElapsedSeconds(0);
    setTotalRemainingMs(nextPlan.intervalSeconds * nextPlan.totalRounds * 1000);
    setCountdownSeconds(PRE_COUNTDOWN_SECONDS);
    setStartedAt(new Date().toISOString());

    countdownEndMsRef.current = Date.now() + PRE_COUNTDOWN_SECONDS * 1000;
    lastRoundRef.current = 1;
    lastBeepKeyRef.current = '';
    setPhase('countdown');
  }, []);

  const pauseSession = useCallback(() => {
    if (phase !== 'running') return;
    pauseStartedMsRef.current = Date.now();
    setPhase('paused');
  }, [phase]);

  const resumeSession = useCallback(() => {
    if (phase !== 'paused') return;
    unlockAudio();
    const pausedDuration = Date.now() - pauseStartedMsRef.current;
    sessionStartMsRef.current += pausedDuration;
    setPhase('running');
  }, [phase]);

  const finishEarly = useCallback(() => {
    setPhase('finished');
  }, []);

  const resetToSetup = useCallback(() => {
    setPhase('setup');
    setPlan(null);
    setRounds([]);
    setStartedAt(null);
    lastBeepKeyRef.current = '';
  }, []);

  const markCurrentRoundDone = useCallback(() => {
    const elapsed = Math.max(1, roundElapsedSeconds);
    const nowIso = new Date().toISOString();
    setRounds((prev) =>
      prev.map((r) =>
        r.roundNumber === currentRound
          ? {
              ...r,
              completed: true,
              workDurationSeconds: r.completed ? r.workDurationSeconds : elapsed,
              completedAt: r.completedAt ?? nowIso,
            }
          : r,
      ),
    );
  }, [currentRound, roundElapsedSeconds]);

  const updateRoundRecord = useCallback(
    (
      roundNumber: number,
      patch: Partial<Pick<EmomRoundRecord, 'weight' | 'reps' | 'completed'>>,
    ) => {
      setRounds((prev) =>
        prev.map((r) => (r.roundNumber === roundNumber ? { ...r, ...patch } : r)),
      );
    },
    [],
  );

  // 開始前 3-2-1 カウントダウン
  useEffect(() => {
    if (phase !== 'countdown' || !plan) return;

    const tick = () => {
      const rem = Math.max(0, countdownEndMsRef.current - Date.now());
      const sec = msToDisplaySeconds(rem);
      setCountdownSeconds(sec);

      if (rem <= 0) {
        sessionStartMsRef.current = Date.now();
        lastRoundRef.current = 1;
        lastBeepKeyRef.current = '';
        playStartSignal(optionsRef.current.soundEnabled, optionsRef.current.vibrationEnabled);
        setPhase('running');
        return;
      }

      const key = `pre-${sec}`;
      if (sec <= 3 && sec >= 1 && lastBeepKeyRef.current !== key) {
        lastBeepKeyRef.current = key;
        playCountdownBeep(optionsRef.current.soundEnabled, optionsRef.current.vibrationEnabled);
      }
    };

    tick();
    const id = window.setInterval(tick, 100);
    return () => window.clearInterval(id);
  }, [phase, plan]);

  // EMOM 本番タイマー
  useEffect(() => {
    if (phase !== 'running' || !plan) return;

    const tick = () => {
      const progress = computeEmomProgress(
        sessionStartMsRef.current,
        Date.now(),
        plan.intervalSeconds,
        plan.totalRounds,
      );

      setCurrentRound(progress.currentRound);
      setRoundRemainingMs(progress.roundRemainingMs);
      setRoundElapsedSeconds(progress.roundElapsedSeconds);
      setTotalRemainingMs(progress.totalRemainingMs);

      if (progress.isFinished) {
        playFinishSignal(optionsRef.current.soundEnabled, optionsRef.current.vibrationEnabled);
        setPhase('finished');
        return;
      }

      // ラウンドが切り替わった瞬間の合図
      if (progress.currentRound !== lastRoundRef.current) {
        lastRoundRef.current = progress.currentRound;
        playStartSignal(optionsRef.current.soundEnabled, optionsRef.current.vibrationEnabled);
      }

      // 残り 3・2・1 秒のカウントダウンビープ
      const remSec = msToDisplaySeconds(progress.roundRemainingMs);
      const beepKey = `r${progress.currentRound}-${remSec}`;
      if (remSec <= 3 && remSec >= 1 && lastBeepKeyRef.current !== beepKey) {
        lastBeepKeyRef.current = beepKey;
        playCountdownBeep(optionsRef.current.soundEnabled, optionsRef.current.vibrationEnabled);
      }
    };

    tick();
    const id = window.setInterval(tick, 120);
    return () => window.clearInterval(id);
  }, [phase, plan]);

  return {
    phase,
    plan,
    countdownSeconds,
    currentRound,
    roundRemainingSeconds: msToDisplaySeconds(roundRemainingMs),
    roundRemainingMs,
    roundElapsedSeconds,
    totalRemainingSeconds: msToDisplaySeconds(totalRemainingMs),
    rounds,
    startedAt,
    startSession,
    pauseSession,
    resumeSession,
    finishEarly,
    resetToSetup,
    markCurrentRoundDone,
    updateRoundRecord,
  };
}
