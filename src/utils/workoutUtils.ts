import type {
  EmomPlan,
  EmomSlotConfig,
  Exercise,
  ExercisePersonalRecords,
  ExerciseProgressPoint,
  PreviousExerciseRecord,
  PrHitResult,
  Workout,
  WorkoutEntry,
  WorkoutSet,
} from '../types/workout';

export function generateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `id_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * 推定 1RM（最大挙上重量換算）を Epley 式で計算する。
 * - reps === 1 の場合はそのまま weight
 * - weight <= 0 または reps <= 0 の場合は 0
 */
export function calculateEstimated1RM(weight: number, reps: number): number {
  if (weight <= 0 || reps <= 0) return 0;
  if (reps === 1) return Math.round(weight * 10) / 10;
  return Math.round(weight * (1 + reps / 30) * 10) / 10;
}

/** エントリの完了セット総ボリューム（重量×回数）を計算 */
export function calculateEntryVolume(entry: WorkoutEntry): number {
  return entry.sets.reduce((sum, set) => {
    if (!set.completed) return sum;
    return sum + set.weight * set.reps;
  }, 0);
}

/** エントリの完了セット最高重量を計算 */
export function calculateEntryMaxWeight(entry: WorkoutEntry): number {
  return entry.sets.reduce((max, set) => {
    if (!set.completed) return max;
    return Math.max(max, set.weight);
  }, 0);
}

/** ワークアウト全体のサマリー集計 */
export function calculateWorkoutSummary(workout: Workout): {
  exerciseCount: number;
  completedSets: number;
  totalSets: number;
  totalVolume: number;
  hasEmom: boolean;
} {
  let completedSets = 0;
  let totalSets = 0;
  let totalVolume = 0;
  let hasEmom = false;

  for (const entry of workout.entries) {
    if (entry.mode === 'emom') hasEmom = true;
    for (const set of entry.sets) {
      totalSets += 1;
      if (set.completed) {
        completedSets += 1;
        totalVolume += set.weight * set.reps;
      }
    }
  }

  return {
    exerciseCount: workout.entries.length,
    completedSets,
    totalSets,
    totalVolume,
    hasEmom,
  };
}

/**
 * 特定種目のこれまでの自己ベスト（推定1RM・実測最大重量・最高回数）を集計する。
 * excludeWorkoutId / excludeSetIds を指定すると、それ以外の完了セットのみを基準として算出できる。
 */
export function calculateExercisePersonalRecords(
  workouts: Workout[],
  exerciseId: string,
  options?: {
    excludeWorkoutId?: string;
    excludeSetIds?: ReadonlySet<string>;
  },
): ExercisePersonalRecords {
  let hasHistory = false;
  let bestEstimated1RM = 0;
  let bestWeight = 0;
  let bestReps = 0;

  for (const workout of workouts) {
    if (options?.excludeWorkoutId && workout.id === options.excludeWorkoutId) continue;
    for (const entry of workout.entries) {
      if (entry.exerciseId !== exerciseId) continue;
      for (const set of entry.sets) {
        if (!set.completed) continue;
        if (options?.excludeSetIds?.has(set.id)) continue;
        hasHistory = true;
        bestWeight = Math.max(bestWeight, set.weight);
        bestReps = Math.max(bestReps, set.reps);
        bestEstimated1RM = Math.max(bestEstimated1RM, calculateEstimated1RM(set.weight, set.reps));
      }
    }
  }

  return {
    hasHistory,
    bestEstimated1RM,
    bestWeight,
    bestReps,
  };
}

/**
 * 今回の完了セットが、既存の自己ベストを上回ったか判定する。
 * 過去の完了記録（hasHistory）が存在する場合のみ PR 更新とみなす。
 */
export function detectPersonalRecord(
  baseline: ExercisePersonalRecords,
  set: Pick<WorkoutSet, 'weight' | 'reps'>,
): PrHitResult {
  const est1RM = calculateEstimated1RM(set.weight, set.reps);
  if (!baseline.hasHistory) {
    return {
      isPr: false,
      new1RM: false,
      newMaxWeight: false,
      newMaxReps: false,
      estimated1RM: est1RM,
      weight: set.weight,
      reps: set.reps,
    };
  }

  const new1RM = est1RM > 0 && est1RM > baseline.bestEstimated1RM;
  const newMaxWeight = set.weight > 0 && set.weight > baseline.bestWeight;
  const newMaxReps = set.reps > 0 && set.reps > baseline.bestReps;

  return {
    isPr: new1RM || newMaxWeight || newMaxReps,
    new1RM,
    newMaxWeight,
    newMaxReps,
    estimated1RM: est1RM,
    weight: set.weight,
    reps: set.reps,
  };
}

/**
 * 種目別の推移ミニグラフ用データ（古い日付→新しい日付の昇順）を生成する。
 */
export function getExerciseProgressPoints(
  workouts: Workout[],
  exerciseId: string,
): ExerciseProgressPoint[] {
  const byDate = new Map<string, ExerciseProgressPoint>();

  for (const workout of workouts) {
    for (const entry of workout.entries) {
      if (entry.exerciseId !== exerciseId) continue;
      const completedSets = entry.sets.filter((s) => s.completed);
      if (completedSets.length === 0) continue;

      const existing = byDate.get(workout.date) ?? {
        date: workout.date,
        estimated1RM: 0,
        maxWeight: 0,
        maxReps: 0,
        totalVolume: 0,
      };

      for (const s of completedSets) {
        existing.estimated1RM = Math.max(
          existing.estimated1RM,
          calculateEstimated1RM(s.weight, s.reps),
        );
        existing.maxWeight = Math.max(existing.maxWeight, s.weight);
        existing.maxReps = Math.max(existing.maxReps, s.reps);
        existing.totalVolume += s.weight * s.reps;
      }

      byDate.set(workout.date, existing);
    }
  }

  return Array.from(byDate.values()).sort((a, b) => a.date.localeCompare(b.date));
}

/**
 * 同じ種目の「前回の記録」を検索する。
 */
export function findPreviousExerciseRecord(
  workouts: Workout[],
  exerciseId: string,
  options?: {
    excludeWorkoutId?: string;
    beforeOrOnDate?: string;
  },
): PreviousExerciseRecord | null {
  const candidates = workouts
    .filter((w) => {
      if (options?.excludeWorkoutId && w.id === options.excludeWorkoutId) return false;
      if (options?.beforeOrOnDate && w.date > options.beforeOrOnDate) return false;
      return true;
    })
    .sort((a, b) => {
      if (a.date !== b.date) return b.date.localeCompare(a.date);
      return b.updatedAt.localeCompare(a.updatedAt);
    });

  for (const workout of candidates) {
    const matchingEntries = workout.entries
      .filter((entry) => entry.exerciseId === exerciseId && entry.sets.length > 0)
      .sort((a, b) => b.order - a.order);

    const withCompleted = matchingEntries.find((e) => e.sets.some((s) => s.completed));
    const chosen = withCompleted ?? matchingEntries[0];
    if (chosen) {
      return {
        workoutId: workout.id,
        date: workout.date,
        entry: chosen,
        totalVolume: calculateEntryVolume(chosen),
        maxWeight: calculateEntryMaxWeight(chosen),
      };
    }
  }

  return null;
}

/**
 * 過去のワークアウトから直近の EMOM セッションを抽出し、EmomPlan として復元する。
 */
export function findLastEmomPlanFromWorkouts(
  workouts: Workout[],
  exercises: Exercise[],
): EmomPlan | null {
  const exerciseMap = new Map(exercises.map((e) => [e.id, e]));
  const sorted = [...workouts].sort((a, b) => {
    if (a.date !== b.date) return b.date.localeCompare(a.date);
    return b.updatedAt.localeCompare(a.updatedAt);
  });

  for (const workout of sorted) {
    const emomEntries = workout.entries
      .filter((e) => e.mode === 'emom' && e.emom)
      .sort((a, b) => b.order - a.order);
    if (emomEntries.length === 0) continue;

    const latestSessionId = emomEntries[0].emom!.sessionId;
    const sessionEntries = emomEntries
      .filter((e) => e.emom?.sessionId === latestSessionId)
      .sort((a, b) => (a.emom?.slotIndex ?? 0) - (b.emom?.slotIndex ?? 0));

    const meta = sessionEntries[0].emom!;
    const slots: EmomSlotConfig[] = sessionEntries.map((entry) => {
      const ex = exerciseMap.get(entry.exerciseId);
      const firstSet = entry.sets[0];
      return {
        id: generateId(),
        exerciseId: entry.exerciseId,
        exerciseName: ex?.name ?? entry.exerciseNameSnapshot,
        bodyPart: ex?.bodyPart ?? entry.bodyPartSnapshot,
        isBodyweight: ex?.isBodyweight ?? (firstSet ? firstSet.weight === 0 : false),
        targetWeight: firstSet ? firstSet.weight : 0,
        targetReps: firstSet ? Math.max(1, firstSet.reps) : 10,
      };
    });

    if (slots.length > 0) {
      return {
        intervalSeconds: meta.intervalSeconds,
        totalRounds: meta.totalRounds,
        slots,
      };
    }
  }

  return null;
}

/** 特定種目の過去履歴を新しい順で全件取得 */
export function getExerciseHistory(workouts: Workout[], exerciseId: string): PreviousExerciseRecord[] {
  const sorted = [...workouts].sort((a, b) => {
    if (a.date !== b.date) return b.date.localeCompare(a.date);
    return b.updatedAt.localeCompare(a.updatedAt);
  });

  const results: PreviousExerciseRecord[] = [];
  for (const workout of sorted) {
    for (const entry of workout.entries) {
      if (entry.exerciseId === exerciseId && entry.sets.length > 0) {
        results.push({
          workoutId: workout.id,
          date: workout.date,
          entry,
          totalVolume: calculateEntryVolume(entry),
          maxWeight: calculateEntryMaxWeight(entry),
        });
      }
    }
  }
  return results;
}

/** セット一覧を簡潔なテキスト（例: 80kg×8 / 80kg×8）に整形 */
export function formatSetsCompact(sets: WorkoutSet[], isBodyweight = false): string {
  const completed = sets.filter((s) => s.completed);
  const target = completed.length > 0 ? completed : sets;
  if (target.length === 0) return '記録なし';

  return target
    .map((s) => {
      const prefix = s.setType === 'warmup' ? 'W:' : '';
      if (isBodyweight && s.weight === 0) {
        return `${prefix}自重×${s.reps}`;
      }
      return `${prefix}${s.weight}${s.weightUnit}×${s.reps}`;
    })
    .join(' / ');
}
