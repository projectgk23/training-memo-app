import { describe, expect, it } from 'vitest';
import { createDefaultExercises } from '../data/defaultExercises';
import type { Workout } from '../types/workout';
import {
  calculateEntryVolume,
  calculateEstimated1RM,
  calculateExercisePersonalRecords,
  calculateWorkoutSummary,
  detectPersonalRecord,
  findLastEmomPlanFromWorkouts,
  findPreviousExerciseRecord,
  formatSetsCompact,
  getExerciseProgressPoints,
} from './workoutUtils';

const sampleWorkouts: Workout[] = [
  {
    id: 'w_nov20',
    date: '2026-11-20',
    startedAt: '2026-11-20T01:00:00.000Z',
    notes: '',
    entries: [
      {
        id: 'e1',
        exerciseId: 'ex_bench_press',
        exerciseNameSnapshot: 'ベンチプレス',
        bodyPartSnapshot: 'chest',
        order: 0,
        mode: 'normal',
        notes: '',
        sets: [
          { id: 's1', order: 0, weight: 75, weightUnit: 'kg', reps: 8, setType: 'working', completed: true },
          { id: 's2', order: 1, weight: 75, weightUnit: 'kg', reps: 8, setType: 'working', completed: true },
        ],
      },
    ],
    createdAt: '2026-11-20T01:00:00.000Z',
    updatedAt: '2026-11-20T01:30:00.000Z',
  },
  {
    id: 'w_nov25',
    date: '2026-11-25',
    startedAt: '2026-11-25T01:00:00.000Z',
    notes: '',
    entries: [
      {
        id: 'e2',
        exerciseId: 'ex_bench_press',
        exerciseNameSnapshot: 'ベンチプレス',
        bodyPartSnapshot: 'chest',
        order: 0,
        mode: 'emom',
        emom: { sessionId: 'em1', intervalSeconds: 60, totalRounds: 20, slotIndex: 0, totalSlots: 2 },
        notes: '',
        sets: [
          { id: 's3', order: 0, weight: 80, weightUnit: 'kg', reps: 5, setType: 'working', completed: true, roundNumber: 1 },
        ],
      },
      {
        id: 'e2b',
        exerciseId: 'ex_pull_up',
        exerciseNameSnapshot: '懸垂（チンニング）',
        bodyPartSnapshot: 'back',
        order: 1,
        mode: 'emom',
        emom: { sessionId: 'em1', intervalSeconds: 60, totalRounds: 20, slotIndex: 1, totalSlots: 2 },
        notes: '',
        sets: [
          { id: 's3b', order: 0, weight: 0, weightUnit: 'kg', reps: 10, setType: 'working', completed: true, roundNumber: 2 },
        ],
      },
    ],
    createdAt: '2026-11-25T01:00:00.000Z',
    updatedAt: '2026-11-25T01:20:00.000Z',
  },
  {
    id: 'w_nov28',
    date: '2026-11-28',
    startedAt: '2026-11-28T01:00:00.000Z',
    notes: '',
    entries: [
      {
        id: 'e3',
        exerciseId: 'ex_bench_press',
        exerciseNameSnapshot: 'ベンチプレス',
        bodyPartSnapshot: 'chest',
        order: 0,
        mode: 'normal',
        notes: '',
        sets: [
          { id: 's4', order: 0, weight: 82.5, weightUnit: 'kg', reps: 6, setType: 'working', completed: false },
        ],
      },
    ],
    createdAt: '2026-11-28T01:00:00.000Z',
    updatedAt: '2026-11-28T01:05:00.000Z',
  },
];

describe('workoutUtils - 前回記録検索・1RM/PR判定・前回EMOM復元', () => {
  it('編集中のワークアウトを除外し、同じ種目の直近の過去記録（EMOM含む）を取得できる', () => {
    const prev = findPreviousExerciseRecord(sampleWorkouts, 'ex_bench_press', {
      excludeWorkoutId: 'w_nov28',
      beforeOrOnDate: '2026-11-28',
    });

    expect(prev).not.toBeNull();
    expect(prev?.date).toBe('2026-11-25');
    expect(prev?.entry.mode).toBe('emom');
    expect(prev?.maxWeight).toBe(80);
  });

  it('過去日付を編集中は、それより未来の記録を前回記録として拾わない', () => {
    const prev = findPreviousExerciseRecord(sampleWorkouts, 'ex_bench_press', {
      excludeWorkoutId: 'w_nov25',
      beforeOrOnDate: '2026-11-25',
    });

    expect(prev?.date).toBe('2026-11-20');
    expect(prev?.maxWeight).toBe(75);
  });

  it('記録が存在しない種目は null を返す', () => {
    const prev = findPreviousExerciseRecord(sampleWorkouts, 'ex_unknown');
    expect(prev).toBeNull();
  });

  it('推定 1RM（Epley式）と自己ベスト・PR更新判定が正確である', () => {
    expect(calculateEstimated1RM(100, 1)).toBe(100);
    expect(calculateEstimated1RM(75, 8)).toBe(95); // 75 * (1 + 8/30) = 95
    expect(calculateEstimated1RM(0, 15)).toBe(0);

    const baseline = calculateExercisePersonalRecords(sampleWorkouts, 'ex_bench_press');
    expect(baseline.hasHistory).toBe(true);
    expect(baseline.bestWeight).toBe(80);
    expect(baseline.bestReps).toBe(8);
    expect(baseline.bestEstimated1RM).toBe(95);

    // 84kg × 6回 -> 推定1RM = 100.8kg（1RM & 最大重量を更新）
    const prHit = detectPersonalRecord(baseline, { weight: 84, reps: 6 });
    expect(prHit.isPr).toBe(true);
    expect(prHit.new1RM).toBe(true);
    expect(prHit.newMaxWeight).toBe(true);
    expect(prHit.newMaxReps).toBe(false);

    // 60kg × 12回 -> 最高回数のみ更新
    const repsHit = detectPersonalRecord(baseline, { weight: 60, reps: 12 });
    expect(repsHit.isPr).toBe(true);
    expect(repsHit.newMaxReps).toBe(true);
    expect(repsHit.new1RM).toBe(false);

    // 初回記録（hasHistory: false）は過剰に PR 発動させない
    const noHistory = calculateExercisePersonalRecords(sampleWorkouts, 'ex_unknown');
    expect(detectPersonalRecord(noHistory, { weight: 60, reps: 10 }).isPr).toBe(false);
  });

  it('推移グラフ用データが古い日付から新しい日付の昇順で算出される', () => {
    const points = getExerciseProgressPoints(sampleWorkouts, 'ex_bench_press');
    expect(points).toHaveLength(2); // w_nov28 は未完了セットのみのため除外
    expect(points[0].date).toBe('2026-11-20');
    expect(points[0].estimated1RM).toBe(95);
    expect(points[1].date).toBe('2026-11-25');
    expect(points[1].maxWeight).toBe(80);
  });

  it('過去ワークアウトから直近の EMOM セッション構成を復元できる', () => {
    const plan = findLastEmomPlanFromWorkouts(sampleWorkouts, createDefaultExercises());
    expect(plan).not.toBeNull();
    expect(plan?.intervalSeconds).toBe(60);
    expect(plan?.totalRounds).toBe(20);
    expect(plan?.slots.map((s) => s.exerciseId)).toEqual(['ex_bench_press', 'ex_pull_up']);
  });

  it('ボリューム計算とコンパクト表示が正しい', () => {
    expect(calculateEntryVolume(sampleWorkouts[0].entries[0])).toBe(75 * 8 * 2);
    const summary = calculateWorkoutSummary(sampleWorkouts[1]);
    expect(summary.hasEmom).toBe(true);
    expect(summary.completedSets).toBe(2);
    expect(summary.totalVolume).toBe(400);

    expect(
      formatSetsCompact(
        [{ id: '1', order: 0, weight: 0, weightUnit: 'kg', reps: 12, setType: 'working', completed: true }],
        true,
      ),
    ).toBe('自重×12');
  });
});
