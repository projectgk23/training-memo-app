import type { EmomPlan, EmomRoundRecord, EmomSlotConfig } from '../types/workout';

/** 終了予定時刻ベースで残りミリ秒と表示用残り秒を計算 */
export function computeRemainingMs(endTimeMs: number, nowMs: number): number {
  return Math.max(0, endTimeMs - nowMs);
}

export function msToDisplaySeconds(ms: number): number {
  return Math.max(0, Math.ceil(ms / 1000));
}

/** EMOM のラウンド番号（1始まり）に対応するスロットを返す */
export function getEmomSlotForRound(slots: EmomSlotConfig[], roundNumber: number): EmomSlotConfig {
  if (slots.length === 0) {
    throw new Error('EMOM スロットが1つも設定されていません');
  }
  const index = (Math.max(1, roundNumber) - 1) % slots.length;
  return slots[index];
}

/** EMOM 開始時の全ラウンド記録配列を生成 */
export function buildInitialEmomRounds(plan: EmomPlan): EmomRoundRecord[] {
  const rounds: EmomRoundRecord[] = [];
  for (let r = 1; r <= plan.totalRounds; r++) {
    const slotIndex = (r - 1) % plan.slots.length;
    const slot = plan.slots[slotIndex];
    rounds.push({
      roundNumber: r,
      slotIndex,
      exerciseId: slot.exerciseId,
      exerciseName: slot.exerciseName,
      bodyPart: slot.bodyPart,
      weight: slot.targetWeight,
      reps: slot.targetReps,
      completed: false,
    });
  }
  return rounds;
}

export interface EmomProgressSnapshot {
  currentRound: number;
  roundRemainingMs: number;
  roundElapsedSeconds: number;
  isFinished: boolean;
  totalRemainingMs: number;
}

/**
 * EMOM セッション開始時刻（一時停止累積時間を補正済み）と現在時刻から、
 * 現在のラウンド番号・ラウンド内残り時間・終了判定を厳密に計算する。
 */
export function computeEmomProgress(
  sessionStartMs: number,
  nowMs: number,
  intervalSeconds: number,
  totalRounds: number,
): EmomProgressSnapshot {
  const intervalMs = intervalSeconds * 1000;
  const totalDurationMs = intervalMs * totalRounds;
  const elapsedMs = Math.max(0, nowMs - sessionStartMs);

  if (elapsedMs >= totalDurationMs) {
    return {
      currentRound: totalRounds,
      roundRemainingMs: 0,
      roundElapsedSeconds: intervalSeconds,
      isFinished: true,
      totalRemainingMs: 0,
    };
  }

  const zeroBasedRound = Math.floor(elapsedMs / intervalMs);
  const currentRound = zeroBasedRound + 1;
  const roundElapsedMs = elapsedMs - zeroBasedRound * intervalMs;
  const roundRemainingMs = intervalMs - roundElapsedMs;

  return {
    currentRound,
    roundRemainingMs,
    roundElapsedSeconds: Math.floor(roundElapsedMs / 1000),
    isFinished: false,
    totalRemainingMs: totalDurationMs - elapsedMs,
  };
}
