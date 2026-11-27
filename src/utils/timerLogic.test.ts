import { describe, expect, it } from 'vitest';
import type { EmomPlan } from '../types/workout';
import {
  buildInitialEmomRounds,
  computeEmomProgress,
  computeRemainingMs,
  getEmomSlotForRound,
  msToDisplaySeconds,
} from './timerLogic';

describe('timerLogic - 通常タイマー＆EMOMタイマー計算', () => {
  const rotatingPlan: EmomPlan = {
    intervalSeconds: 60,
    totalRounds: 6,
    slots: [
      { id: '1', exerciseId: 'ex_pull_up', exerciseName: '懸垂', bodyPart: 'back', isBodyweight: true, targetWeight: 0, targetReps: 8 },
      { id: '2', exerciseId: 'ex_push_up', exerciseName: '腕立て', bodyPart: 'chest', isBodyweight: true, targetWeight: 0, targetReps: 15 },
      { id: '3', exerciseId: 'ex_air_squat', exerciseName: 'スクワット', bodyPart: 'legs', isBodyweight: true, targetWeight: 0, targetReps: 20 },
    ],
  };

  it('終了予定時刻ベースで残りミリ秒と表示秒数を正確に計算する', () => {
    expect(computeRemainingMs(10_000, 7_500)).toBe(2_500);
    expect(msToDisplaySeconds(2_500)).toBe(3);
    expect(computeRemainingMs(10_000, 12_000)).toBe(0);
    expect(msToDisplaySeconds(0)).toBe(0);
  });

  it('複数種目の EMOM ローテーション順序が正しい', () => {
    expect(getEmomSlotForRound(rotatingPlan.slots, 1).exerciseId).toBe('ex_pull_up');
    expect(getEmomSlotForRound(rotatingPlan.slots, 2).exerciseId).toBe('ex_push_up');
    expect(getEmomSlotForRound(rotatingPlan.slots, 3).exerciseId).toBe('ex_air_squat');
    expect(getEmomSlotForRound(rotatingPlan.slots, 4).exerciseId).toBe('ex_pull_up');

    const rounds = buildInitialEmomRounds(rotatingPlan);
    expect(rounds).toHaveLength(6);
    expect(rounds.map((r) => r.exerciseName)).toEqual([
      '懸垂',
      '腕立て',
      'スクワット',
      '懸垂',
      '腕立て',
      'スクワット',
    ]);
  });

  it('EMOM のラウンド進行・複数ラウンド跨ぎ復帰・完了判定が正確である', () => {
    const start = 1_000_000;

    // 開始25秒後 -> Round 1、残り35秒
    const p1 = computeEmomProgress(start, start + 25_000, 60, 6);
    expect(p1.currentRound).toBe(1);
    expect(p1.roundElapsedSeconds).toBe(25);
    expect(p1.roundRemainingMs).toBe(35_000);
    expect(p1.isFinished).toBe(false);

    // ちょうど60秒後 -> Round 2 開始
    const p2 = computeEmomProgress(start, start + 60_000, 60, 6);
    expect(p2.currentRound).toBe(2);
    expect(p2.roundRemainingMs).toBe(60_000);

    // バックグラウンド復帰で 3分15秒経過 -> Round 4、残り45秒
    const p4 = computeEmomProgress(start, start + 195_000, 60, 6);
    expect(p4.currentRound).toBe(4);
    expect(p4.roundElapsedSeconds).toBe(15);
    expect(p4.roundRemainingMs).toBe(45_000);
    expect(p4.isFinished).toBe(false);

    // 6分経過 -> 終了
    const pEnd = computeEmomProgress(start, start + 360_000, 60, 6);
    expect(pEnd.isFinished).toBe(true);
    expect(pEnd.roundRemainingMs).toBe(0);
    expect(pEnd.totalRemainingMs).toBe(0);
  });
});
