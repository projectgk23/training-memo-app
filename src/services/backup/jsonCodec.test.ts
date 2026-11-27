import { beforeEach, describe, expect, it } from 'vitest';
import { CURRENT_SCHEMA_VERSION, type Workout, type WorkoutTemplate } from '../../types/workout';
import {
  initializeDatabaseIfNeeded,
  loadAllExercises,
  loadAllTemplates,
  loadAllWorkouts,
  resetDbForTest,
  saveTemplate,
  saveWorkout,
} from '../storage/db';
import {
  applyImportData,
  buildExportData,
  parseAndValidateImportJson,
  serializeExportData,
} from './jsonCodec';

describe('jsonCodec - JSONエクスポート・インポート移行テスト', () => {
  beforeEach(async () => {
    await resetDbForTest();
    await initializeDatabaseIfNeeded();
  });

  it('通常記録（セットメモ付き）・EMOM記録・テンプレートを JSON 出力し、DBクリア後に完全復元できる', async () => {
    const workout: Workout = {
      id: 'w_001',
      date: '2026-11-28',
      startedAt: '2026-11-28T01:00:00.000Z',
      finishedAt: '2026-11-28T01:45:00.000Z',
      notes: '絶好調',
      entries: [
        {
          id: 'e_001',
          exerciseId: 'ex_bench_press',
          exerciseNameSnapshot: 'ベンチプレス',
          bodyPartSnapshot: 'chest',
          order: 0,
          mode: 'normal',
          notes: '胸に効いた',
          sets: [
            {
              id: 's_001',
              order: 0,
              weight: 80,
              weightUnit: 'kg',
              reps: 8,
              setType: 'working',
              completed: true,
              notes: 'ラスト1回ギリギリ',
              completedAt: '2026-11-28T01:10:00.000Z',
            },
          ],
        },
        {
          id: 'e_002',
          exerciseId: 'ex_pull_up',
          exerciseNameSnapshot: '懸垂（チンニング）',
          bodyPartSnapshot: 'back',
          order: 1,
          mode: 'emom',
          emom: {
            sessionId: 'emom_001',
            intervalSeconds: 60,
            totalRounds: 15,
            slotIndex: 0,
            totalSlots: 1,
          },
          notes: '15分EMOM完走',
          sets: [
            {
              id: 's_002',
              order: 0,
              weight: 0,
              weightUnit: 'kg',
              reps: 8,
              setType: 'working',
              completed: true,
              roundNumber: 1,
              workDurationSeconds: 26,
              completedAt: '2026-11-28T01:20:26.000Z',
            },
          ],
        },
      ],
      createdAt: '2026-11-28T01:00:00.000Z',
      updatedAt: '2026-11-28T01:45:00.000Z',
    };

    const template: WorkoutTemplate = {
      id: 'tpl_chest',
      name: '胸の日ルーティン',
      notes: '基本メニュー',
      items: [
        {
          id: 'ti_1',
          exerciseId: 'ex_bench_press',
          exerciseNameSnapshot: 'ベンチプレス',
          bodyPartSnapshot: 'chest',
          sets: [
            { weight: 80, weightUnit: 'kg', reps: 8, setType: 'working' },
            { weight: 80, weightUnit: 'kg', reps: 8, setType: 'working' },
          ],
        },
      ],
      createdAt: '2026-11-28T01:00:00.000Z',
      updatedAt: '2026-11-28T01:00:00.000Z',
    };

    await saveWorkout(workout);
    await saveTemplate(template);

    const exported = await buildExportData();
    expect(exported.schemaVersion).toBe(CURRENT_SCHEMA_VERSION);
    expect(exported.workouts).toHaveLength(1);
    expect(exported.templates).toHaveLength(1);
    expect(exported.exercises.length).toBeGreaterThan(10);

    const jsonText = serializeExportData(exported);

    await resetDbForTest();
    const parsed = parseAndValidateImportJson(jsonText);
    const result = await applyImportData(parsed, 'replace');

    expect(result.importedWorkouts).toBe(1);
    expect(result.importedTemplates).toBe(1);

    const restoredWorkouts = await loadAllWorkouts();
    const restoredExercises = await loadAllExercises();
    const restoredTemplates = await loadAllTemplates();

    expect(restoredWorkouts).toHaveLength(1);
    expect(restoredWorkouts[0]).toEqual(workout);
    expect(restoredTemplates).toEqual([template]);
    expect(restoredExercises.length).toBe(exported.exercises.length);
  });

  it('マージインポートでは既存のワークアウトを消さず、templates 未定義の旧JSONも後方互換で読み込める', async () => {
    const existingWorkout: Workout = {
      id: 'w_existing',
      date: '2026-11-27',
      startedAt: '2026-11-27T01:00:00.000Z',
      notes: '既存',
      entries: [],
      createdAt: '2026-11-27T01:00:00.000Z',
      updatedAt: '2026-11-27T01:00:00.000Z',
    };
    await saveWorkout(existingWorkout);

    const incomingJson = JSON.stringify({
      schemaVersion: 1,
      app: { name: 'TrainingMemoApp', version: '1.0.0' },
      exportedAt: '2026-11-28T01:00:00.000Z',
      settings: {
        weightUnit: 'kg',
        defaultRestSeconds: 90,
        autoStartRestTimer: true,
        soundEnabled: true,
        vibrationEnabled: true,
        theme: 'dark',
      },
      exercises: [],
      workouts: [
        {
          id: 'w_new',
          date: '2026-11-28',
          startedAt: '2026-11-28T01:00:00.000Z',
          notes: '追加分',
          entries: [],
          createdAt: '2026-11-28T01:00:00.000Z',
          updatedAt: '2026-11-28T01:00:00.000Z',
        },
      ],
    });

    const parsed = parseAndValidateImportJson(incomingJson);
    await applyImportData(parsed, 'merge');

    const all = await loadAllWorkouts();
    expect(all.map((w) => w.id)).toEqual(['w_new', 'w_existing']);
  });

  it('不正な JSON・未対応バージョン・不正な日付・負の重量はエラーになる', () => {
    expect(() => parseAndValidateImportJson('{ broken json')).toThrow('構文');
    expect(() =>
      parseAndValidateImportJson(JSON.stringify({ schemaVersion: 99, exercises: [], workouts: [] })),
    ).toThrow('schemaVersion');
    expect(() =>
      parseAndValidateImportJson(
        JSON.stringify({
          schemaVersion: 1,
          exercises: [],
          workouts: [{ id: 'w1', date: '2026/11/28', entries: [] }],
        }),
      ),
    ).toThrow('YYYY-MM-DD');
    expect(() =>
      parseAndValidateImportJson(
        JSON.stringify({
          schemaVersion: 1,
          exercises: [],
          workouts: [
            {
              id: 'w1',
              date: '2026-11-28',
              entries: [
                {
                  id: 'e1',
                  exerciseId: 'ex1',
                  sets: [{ id: 's1', weight: -10, reps: 5, completed: true }],
                },
              ],
            },
          ],
        }),
      ),
    ).toThrow('負の値');
  });
});
