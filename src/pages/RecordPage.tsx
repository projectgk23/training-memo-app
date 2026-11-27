import React, { useMemo, useState } from 'react';
import {
  Check,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  Copy,
  History,
  Layers,
  MessageSquare,
  Plus,
  Timer,
  Trash2,
  Trophy,
} from 'lucide-react';
import { ExercisePickerModal } from '../components/ExercisePickerModal';
import type { PrCelebrationEvent } from '../components/PrCelebrationToast';
import { TemplateModal } from '../components/TemplateModal';
import { useAppData } from '../context/AppDataContext';
import { BODY_PART_LABELS } from '../data/defaultExercises';
import type {
  Exercise,
  Workout,
  WorkoutEntry,
  WorkoutSet,
  WorkoutTemplate,
} from '../types/workout';
import { formatDateJapanese, formatShortDate, toLocalDateString } from '../utils/dateUtils';
import {
  calculateExercisePersonalRecords,
  calculateWorkoutSummary,
  detectPersonalRecord,
  findPreviousExerciseRecord,
  formatSetsCompact,
  generateId,
} from '../utils/workoutUtils';

interface RecordPageProps {
  selectedDate: string;
  onChangeDate: (dateStr: string) => void;
  onSetCompleted: () => void;
  onOpenEmom: () => void;
  onPrAchieved: (event: PrCelebrationEvent) => void;
}

const WEIGHT_STEP = 2;

function shiftDate(dateStr: string, deltaDays: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d + deltaDays);
  return toLocalDateString(dt);
}

export const RecordPage: React.FC<RecordPageProps> = ({
  selectedDate,
  onChangeDate,
  onSetCompleted,
  onOpenEmom,
  onPrAchieved,
}) => {
  const {
    exercises,
    workouts,
    templates,
    settings,
    upsertWorkout,
    upsertExercise,
    upsertTemplate,
    removeTemplate,
  } = useAppData();

  const [pickerOpen, setPickerOpen] = useState(false);
  const [templateOpen, setTemplateOpen] = useState(false);
  const [openMemoSetIds, setOpenMemoSetIds] = useState<Record<string, boolean>>({});
  const [prHitSetIds, setPrHitSetIds] = useState<Record<string, string[]>>({});

  const exerciseMap = useMemo(() => {
    const map = new Map<string, Exercise>();
    for (const ex of exercises) map.set(ex.id, ex);
    return map;
  }, [exercises]);

  const currentWorkout = useMemo(
    () => workouts.find((w) => w.date === selectedDate) ?? null,
    [workouts, selectedDate],
  );

  const summary = useMemo(
    () => (currentWorkout ? calculateWorkoutSummary(currentWorkout) : null),
    [currentWorkout],
  );

  const persistWorkout = async (next: Workout) => {
    await upsertWorkout({
      ...next,
      updatedAt: new Date().toISOString(),
    });
  };

  const ensureWorkout = (): Workout => {
    if (currentWorkout) return currentWorkout;
    const now = new Date().toISOString();
    return {
      id: generateId(),
      date: selectedDate,
      startedAt: now,
      notes: '',
      entries: [],
      createdAt: now,
      updatedAt: now,
    };
  };

  const checkAndNotifyPr = (
    entry: WorkoutEntry,
    candidateSets: WorkoutSet[],
    excludeIds: Set<string>,
  ) => {
    const baseline = calculateExercisePersonalRecords(workouts, entry.exerciseId, {
      excludeSetIds: excludeIds,
    });
    if (!baseline.hasHistory) return;

    const exerciseName = exerciseMap.get(entry.exerciseId)?.name ?? entry.exerciseNameSnapshot;
    let bestEvent: PrCelebrationEvent | null = null;
    const updatedHits: Record<string, string[]> = {};

    for (const set of candidateSets) {
      const hit = detectPersonalRecord(baseline, set);
      if (!hit.isPr) continue;

      const badges: string[] = [];
      if (hit.new1RM) badges.push(`推定1RM ${hit.estimated1RM}${set.weightUnit}`);
      if (hit.newMaxWeight) badges.push(`最大重量 ${hit.weight}${set.weightUnit}`);
      if (hit.newMaxReps) badges.push(`最高回数 ${hit.reps}回`);

      updatedHits[set.id] = badges;
      bestEvent = {
        id: generateId(),
        exerciseName,
        badges,
        detail: `${set.weight > 0 ? `${set.weight}${set.weightUnit} × ` : ''}${set.reps}回`,
        unit: set.weightUnit,
      };
    }

    if (Object.keys(updatedHits).length > 0) {
      setPrHitSetIds((prev) => ({ ...prev, ...updatedHits }));
    }
    if (bestEvent) {
      onPrAchieved(bestEvent);
    }
  };

  const handleAddExercise = async (exercise: Exercise) => {
    const base = ensureWorkout();
    const prev = findPreviousExerciseRecord(workouts, exercise.id, {
      excludeWorkoutId: base.id,
      beforeOrOnDate: selectedDate,
    });

    const firstPrevSet = prev?.entry.sets[0];
    const initialSet: WorkoutSet = {
      id: generateId(),
      order: 0,
      weight: firstPrevSet ? firstPrevSet.weight : exercise.isBodyweight ? 0 : 20,
      weightUnit: settings.weightUnit,
      reps: firstPrevSet ? firstPrevSet.reps : 10,
      setType: 'working',
      completed: false,
    };

    const newEntry: WorkoutEntry = {
      id: generateId(),
      exerciseId: exercise.id,
      exerciseNameSnapshot: exercise.name,
      bodyPartSnapshot: exercise.bodyPart,
      order: base.entries.length,
      mode: 'normal',
      notes: '',
      sets: [initialSet],
    };

    await persistWorkout({
      ...base,
      entries: [...base.entries, newEntry],
    });
  };

  const handleApplyTemplate = async (template: WorkoutTemplate) => {
    const base = ensureWorkout();
    const newEntries: WorkoutEntry[] = template.items.map((item, idx) => {
      const ex = exerciseMap.get(item.exerciseId);
      const sets: WorkoutSet[] = item.sets.map((s, sIdx) => ({
        id: generateId(),
        order: sIdx,
        weight: s.weight,
        weightUnit: s.weightUnit,
        reps: s.reps,
        setType: s.setType,
        completed: false,
      }));
      return {
        id: generateId(),
        exerciseId: item.exerciseId,
        exerciseNameSnapshot: ex?.name ?? item.exerciseNameSnapshot,
        bodyPartSnapshot: ex?.bodyPart ?? item.bodyPartSnapshot,
        order: base.entries.length + idx,
        mode: 'normal',
        notes: '',
        sets:
          sets.length > 0
            ? sets
            : [
                {
                  id: generateId(),
                  order: 0,
                  weight: ex?.isBodyweight ? 0 : 20,
                  weightUnit: settings.weightUnit,
                  reps: 10,
                  setType: 'working',
                  completed: false,
                },
              ],
      };
    });

    await persistWorkout({
      ...base,
      entries: [...base.entries, ...newEntries],
    });
  };

  const updateEntry = async (entryId: string, updater: (entry: WorkoutEntry) => WorkoutEntry) => {
    if (!currentWorkout) return;
    await persistWorkout({
      ...currentWorkout,
      entries: currentWorkout.entries.map((e) => (e.id === entryId ? updater(e) : e)),
    });
  };

  const removeEntry = async (entryId: string) => {
    if (!currentWorkout) return;
    await persistWorkout({
      ...currentWorkout,
      entries: currentWorkout.entries
        .filter((e) => e.id !== entryId)
        .map((e, idx) => ({ ...e, order: idx })),
    });
  };

  const handleCopyPreviousSets = async (entry: WorkoutEntry) => {
    if (!currentWorkout) return;
    const prev = findPreviousExerciseRecord(workouts, entry.exerciseId, {
      excludeWorkoutId: currentWorkout.id,
      beforeOrOnDate: selectedDate,
    });
    if (!prev || prev.entry.sets.length === 0) return;

    const copiedSets: WorkoutSet[] = prev.entry.sets.map((s, idx) => ({
      id: generateId(),
      order: idx,
      weight: s.weight,
      weightUnit: s.weightUnit,
      reps: s.reps,
      setType: s.setType,
      completed: false,
    }));

    await updateEntry(entry.id, (e) => ({ ...e, sets: copiedSets }));
  };

  const handleCompleteAllSets = async (entry: WorkoutEntry) => {
    const nowIso = new Date().toISOString();
    const hasIncomplete = entry.sets.some((s) => !s.completed);
    const newlyCompleted = hasIncomplete ? entry.sets.filter((s) => !s.completed) : [];

    await updateEntry(entry.id, (e) => ({
      ...e,
      sets: e.sets.map((s) => ({
        ...s,
        completed: hasIncomplete,
        completedAt: hasIncomplete ? s.completedAt ?? nowIso : undefined,
      })),
    }));

    if (hasIncomplete && newlyCompleted.length > 0) {
      checkAndNotifyPr(
        entry,
        newlyCompleted.map((s) => ({ ...s, completed: true })),
        new Set(newlyCompleted.map((s) => s.id)),
      );
    } else if (!hasIncomplete) {
      setPrHitSetIds((prev) => {
        const next = { ...prev };
        for (const s of entry.sets) delete next[s.id];
        return next;
      });
    }
  };

  const handleAddSet = async (entry: WorkoutEntry) => {
    const last = entry.sets[entry.sets.length - 1];
    const ex = exerciseMap.get(entry.exerciseId);
    const nextSet: WorkoutSet = {
      id: generateId(),
      order: entry.sets.length,
      weight: last ? last.weight : ex?.isBodyweight ? 0 : 20,
      weightUnit: last ? last.weightUnit : settings.weightUnit,
      reps: last ? last.reps : 10,
      setType: 'working',
      completed: false,
    };
    await updateEntry(entry.id, (e) => ({ ...e, sets: [...e.sets, nextSet] }));
  };

  const handleUpdateSet = async (
    entry: WorkoutEntry,
    setId: string,
    patch: Partial<WorkoutSet>,
    options?: { triggerTimer?: boolean; checkPr?: boolean },
  ) => {
    const targetSet = entry.sets.find((s) => s.id === setId);
    const updatedSet = targetSet ? { ...targetSet, ...patch } : null;

    await updateEntry(entry.id, (e) => ({
      ...e,
      sets: e.sets.map((s) => (s.id === setId ? { ...s, ...patch } : s)),
    }));

    if (options?.checkPr && updatedSet && updatedSet.completed) {
      checkAndNotifyPr(entry, [updatedSet], new Set([setId]));
    } else if (patch.completed === false) {
      setPrHitSetIds((prev) => {
        if (!(setId in prev)) return prev;
        const next = { ...prev };
        delete next[setId];
        return next;
      });
    }

    if (options?.triggerTimer) {
      onSetCompleted();
    }
  };

  const handleDeleteSet = async (entryId: string, setId: string) => {
    await updateEntry(entryId, (e) => ({
      ...e,
      sets: e.sets.filter((s) => s.id !== setId).map((s, idx) => ({ ...s, order: idx })),
    }));
  };

  const toggleSetMemo = (setId: string) => {
    setOpenMemoSetIds((prev) => ({ ...prev, [setId]: !prev[setId] }));
  };

  const todayStr = toLocalDateString();
  const isToday = selectedDate === todayStr;

  return (
    <div className="space-y-4">
      {/* 日付ヘッダー */}
      <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
        <button
          type="button"
          onClick={() => onChangeDate(shiftDate(selectedDate, -1))}
          aria-label="前の日"
          className="rounded-xl p-2 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>

        <div className="text-center">
          <div className="text-base font-bold">{formatDateJapanese(selectedDate)}</div>
          {!isToday && (
            <button
              type="button"
              onClick={() => onChangeDate(todayStr)}
              className="mt-0.5 text-xs font-semibold text-emerald-600 hover:underline dark:text-emerald-400"
            >
              今日に戻る
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => onChangeDate(shiftDate(selectedDate, 1))}
          aria-label="次の日"
          className="rounded-xl p-2 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          <ChevronRight className="h-5 w-5" />
        </button>
      </div>

      {/* サマリーバー */}
      {summary && summary.exerciseCount > 0 && (
        <div className="grid grid-cols-3 gap-2">
          <div className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-center dark:border-slate-800 dark:bg-slate-900">
            <div className="text-[11px] text-slate-500 dark:text-slate-400">種目</div>
            <div className="text-base font-bold">{summary.exerciseCount}</div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-center dark:border-slate-800 dark:bg-slate-900">
            <div className="text-[11px] text-slate-500 dark:text-slate-400">完了セット</div>
            <div className="text-base font-bold">
              {summary.completedSets}
              <span className="text-xs font-normal text-slate-400">/{summary.totalSets}</span>
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-center dark:border-slate-800 dark:bg-slate-900">
            <div className="text-[11px] text-slate-500 dark:text-slate-400">総ボリューム</div>
            <div className="text-base font-bold tabular-nums">
              {Math.round(summary.totalVolume).toLocaleString()}
              <span className="ml-0.5 text-xs font-normal text-slate-400">{settings.weightUnit}</span>
            </div>
          </div>
        </div>
      )}

      {/* 種目エントリ一覧 */}
      {!currentWorkout || currentWorkout.entries.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white/60 p-7 text-center dark:border-slate-700 dark:bg-slate-900/50">
          <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
            まだこの日の記録はありません
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            種目を追加するか、保存済みテンプレート・EMOM モードから始めましょう
          </p>
          <div className="mt-5 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
            <button
              type="button"
              onClick={() => setPickerOpen(true)}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-sm font-bold text-white shadow hover:bg-emerald-500"
            >
              <Plus className="h-4 w-4" />
              種目を追加して記録
            </button>
            <button
              type="button"
              onClick={() => setTemplateOpen(true)}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <Layers className="h-4 w-4 text-emerald-500" />
              テンプレート
            </button>
            <button
              type="button"
              onClick={onOpenEmom}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-violet-500/50 bg-violet-500/10 px-4 py-3 text-sm font-bold text-violet-600 hover:bg-violet-500/20 dark:text-violet-300"
            >
              <Timer className="h-4 w-4" />
              EMOM
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {currentWorkout.entries.map((entry) => {
            const exercise = exerciseMap.get(entry.exerciseId);
            const isBodyweight = exercise?.isBodyweight ?? false;
            const prevRecord = findPreviousExerciseRecord(workouts, entry.exerciseId, {
              excludeWorkoutId: currentWorkout.id,
              beforeOrOnDate: selectedDate,
            });
            const personalRecords = calculateExercisePersonalRecords(workouts, entry.exerciseId);
            const allCompleted =
              entry.sets.length > 0 && entry.sets.every((s) => s.completed);

            return (
              <section
                key={entry.id}
                className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900"
              >
                {/* カードヘッダー */}
                <div className="flex items-start justify-between gap-2 border-b border-slate-100 px-4 py-3 dark:border-slate-800">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-bold">
                        {exercise?.name ?? entry.exerciseNameSnapshot}
                      </h3>
                      <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                        {BODY_PART_LABELS[exercise?.bodyPart ?? entry.bodyPartSnapshot]}
                      </span>
                      {entry.mode === 'emom' && (
                        <span className="inline-flex items-center gap-1 rounded-md bg-violet-500/15 px-1.5 py-0.5 text-[11px] font-bold text-violet-600 dark:text-violet-300">
                          <Timer className="h-3 w-3" />
                          EMOM {entry.emom ? `${entry.emom.intervalSeconds}s×${entry.emom.totalRounds}R` : ''}
                        </span>
                      )}
                    </div>

                    {/* 自己ベスト表示（推定1RM・最高回数・最大重量） */}
                    {personalRecords.hasHistory && (
                      <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px]">
                        <span className="inline-flex items-center gap-1 font-bold text-amber-600 dark:text-amber-400">
                          <Trophy className="h-3 w-3" />
                          自己ベスト
                        </span>
                        {personalRecords.bestEstimated1RM > 0 && (
                          <span className="rounded bg-amber-500/15 px-1.5 py-0.5 font-semibold text-amber-700 dark:text-amber-300">
                            推定1RM {personalRecords.bestEstimated1RM}
                            {settings.weightUnit}
                          </span>
                        )}
                        {personalRecords.bestWeight > 0 && (
                          <span className="text-slate-500 dark:text-slate-400">
                            最大 {personalRecords.bestWeight}
                            {settings.weightUnit}
                          </span>
                        )}
                        {personalRecords.bestReps > 0 && (
                          <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 font-semibold text-emerald-700 dark:text-emerald-300">
                            最高 {personalRecords.bestReps}回
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    {entry.sets.length > 0 && (
                      <button
                        type="button"
                        onClick={() => handleCompleteAllSets(entry)}
                        className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition ${
                          allCompleted
                            ? 'bg-emerald-600 text-white hover:bg-emerald-500'
                            : 'border border-emerald-500/40 bg-emerald-500/10 text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-300'
                        }`}
                      >
                        <CheckCheck className="h-3.5 w-3.5" />
                        {allCompleted ? '全完了済' : '全セット完了'}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => removeEntry(entry.id)}
                      aria-label="種目を削除"
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/10 hover:text-rose-500"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {/* 同じ種目の前回記録バナー */}
                <div className="flex items-center justify-between gap-2 bg-slate-50 px-4 py-2 text-xs dark:bg-slate-800/60">
                  {prevRecord ? (
                    <>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 font-semibold text-emerald-700 dark:text-emerald-400">
                          <History className="h-3.5 w-3.5 shrink-0" />
                          <span>前回 ({formatShortDate(prevRecord.date)})</span>
                          {prevRecord.entry.mode === 'emom' && (
                            <span className="rounded bg-violet-500/20 px-1 text-[10px] text-violet-600 dark:text-violet-300">
                              EMOM
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 truncate text-slate-600 dark:text-slate-300">
                          {formatSetsCompact(prevRecord.entry.sets, isBodyweight)}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleCopyPreviousSets(entry)}
                        className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-300"
                      >
                        <Copy className="h-3 w-3" />
                        前回コピー
                      </button>
                    </>
                  ) : (
                    <div className="flex items-center gap-1.5 text-slate-400">
                      <History className="h-3.5 w-3.5" />
                      <span>前回の記録なし（初回）</span>
                    </div>
                  )}
                </div>

                {/* セット一覧テーブル */}
                <div className="p-3 space-y-2">
                  <div className="grid grid-cols-[34px_1fr_1fr_40px_28px_28px] items-center gap-1 px-1 text-[11px] font-semibold text-slate-400">
                    <span className="text-center">SET</span>
                    <span className="text-center">
                      {isBodyweight ? `荷重(${settings.weightUnit})` : `重量(${settings.weightUnit})`}
                    </span>
                    <span className="text-center">回数</span>
                    <span className="text-center">完了</span>
                    <span className="text-center">メモ</span>
                    <span />
                  </div>

                  {entry.sets.map((set, idx) => {
                    const prevMatchingSet = prevRecord?.entry.sets[idx];
                    const hasMemo = Boolean(set.notes && set.notes.trim().length > 0);
                    const memoExpanded = Boolean(openMemoSetIds[set.id]);
                    const prBadges = prHitSetIds[set.id];

                    return (
                      <div key={set.id} className="space-y-1">
                        <div
                          className={`grid grid-cols-[34px_1fr_1fr_40px_28px_28px] items-center gap-1 rounded-xl p-1 transition-colors ${
                            prBadges
                              ? 'bg-amber-500/15 ring-1 ring-amber-400/60'
                              : set.completed
                                ? 'bg-emerald-500/10 dark:bg-emerald-500/15'
                                : 'bg-slate-50 dark:bg-slate-800/50'
                          }`}
                        >
                          {/* セット番号 & ウォームアップ切替 */}
                          <button
                            type="button"
                            title="タップでウォームアップ / 本番切替"
                            onClick={() =>
                              handleUpdateSet(entry, set.id, {
                                setType: set.setType === 'warmup' ? 'working' : 'warmup',
                              })
                            }
                            className={`flex h-9 w-8 items-center justify-center rounded-lg text-xs font-bold ${
                              set.setType === 'warmup'
                                ? 'bg-amber-500/20 text-amber-600 dark:text-amber-300'
                                : 'bg-white text-slate-700 dark:bg-slate-800 dark:text-slate-200'
                            }`}
                          >
                            {set.setType === 'warmup' ? 'W' : set.roundNumber ? `R${set.roundNumber}` : idx + 1}
                          </button>

                          {/* 重量（±2kg ステップ） */}
                          <div className="flex items-center rounded-lg border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900">
                            <button
                              type="button"
                              aria-label="重量を2減らす"
                              onClick={() =>
                                handleUpdateSet(entry, set.id, {
                                  weight: Math.max(0, Number((set.weight - WEIGHT_STEP).toFixed(2))),
                                })
                              }
                              className="px-1.5 py-2 text-xs font-bold text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                            >
                              -
                            </button>
                            <input
                              type="number"
                              inputMode="decimal"
                              step="0.5"
                              min="0"
                              aria-label="重量"
                              value={set.weight}
                              onChange={(e) => {
                                const val = parseFloat(e.target.value);
                                void handleUpdateSet(entry, set.id, {
                                  weight: Number.isNaN(val) ? 0 : Math.max(0, val),
                                });
                              }}
                              className="w-full bg-transparent py-1.5 text-center text-sm font-bold tabular-nums outline-none"
                            />
                            <button
                              type="button"
                              aria-label="重量を2増やす"
                              onClick={() =>
                                handleUpdateSet(entry, set.id, {
                                  weight: Number((set.weight + WEIGHT_STEP).toFixed(2)),
                                })
                              }
                              className="px-1.5 py-2 text-xs font-bold text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                            >
                              +
                            </button>
                          </div>

                          {/* 回数 */}
                          <div className="flex items-center rounded-lg border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900">
                            <button
                              type="button"
                              aria-label="回数を減らす"
                              onClick={() =>
                                handleUpdateSet(entry, set.id, {
                                  reps: Math.max(0, set.reps - 1),
                                })
                              }
                              className="px-1.5 py-2 text-xs font-bold text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                            >
                              -
                            </button>
                            <input
                              type="number"
                              inputMode="numeric"
                              min="0"
                              aria-label="回数"
                              value={set.reps}
                              onChange={(e) => {
                                const val = parseInt(e.target.value, 10);
                                void handleUpdateSet(entry, set.id, {
                                  reps: Number.isNaN(val) ? 0 : Math.max(0, val),
                                });
                              }}
                              className="w-full bg-transparent py-1.5 text-center text-sm font-bold tabular-nums outline-none"
                            />
                            <button
                              type="button"
                              aria-label="回数を増やす"
                              onClick={() =>
                                handleUpdateSet(entry, set.id, {
                                  reps: set.reps + 1,
                                })
                              }
                              className="px-1.5 py-2 text-xs font-bold text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                            >
                              +
                            </button>
                          </div>

                          {/* 完了ボタン */}
                          <button
                            type="button"
                            aria-label={set.completed ? '完了を取り消す' : 'セット完了'}
                            onClick={() => {
                              const nextCompleted = !set.completed;
                              void handleUpdateSet(
                                entry,
                                set.id,
                                {
                                  completed: nextCompleted,
                                  completedAt: nextCompleted ? new Date().toISOString() : undefined,
                                },
                                {
                                  triggerTimer: nextCompleted && settings.autoStartRestTimer,
                                  checkPr: nextCompleted,
                                },
                              );
                            }}
                            className={`flex h-9 w-10 items-center justify-center rounded-lg transition-colors ${
                              set.completed
                                ? 'bg-emerald-600 text-white'
                                : 'border border-slate-300 bg-white text-slate-400 hover:border-emerald-500 dark:border-slate-700 dark:bg-slate-900'
                            }`}
                          >
                            <Check className="h-4 w-4" />
                          </button>

                          {/* セットメモ開閉ボタン */}
                          <button
                            type="button"
                            aria-label="セットメモを編集"
                            onClick={() => toggleSetMemo(set.id)}
                            className={`flex h-8 w-7 items-center justify-center rounded-lg transition-colors ${
                              hasMemo || memoExpanded
                                ? 'bg-sky-500/15 text-sky-600 dark:text-sky-400'
                                : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-200'
                            }`}
                          >
                            <MessageSquare className="h-3.5 w-3.5" />
                          </button>

                          {/* 削除 */}
                          <button
                            type="button"
                            aria-label="セット削除"
                            onClick={() => handleDeleteSet(entry.id, set.id)}
                            className="flex h-8 w-7 items-center justify-center rounded-lg text-slate-400 hover:text-rose-500"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        {/* セットメモ入力欄（展開時）または入力済みメモ表示 */}
                        {memoExpanded ? (
                          <div className="px-1">
                            <input
                              type="text"
                              value={set.notes ?? ''}
                              onChange={(e) => {
                                const val = e.target.value;
                                void handleUpdateSet(entry, set.id, {
                                  notes: val.length > 0 ? val : undefined,
                                });
                              }}
                              placeholder={`Set ${idx + 1} のメモ（例: ギリギリ挙がった / フォーム崩れ）`}
                              className="w-full rounded-lg border border-sky-500/40 bg-sky-500/5 px-2.5 py-1.5 text-xs outline-none focus:border-sky-500"
                            />
                          </div>
                        ) : hasMemo ? (
                          <button
                            type="button"
                            onClick={() => toggleSetMemo(set.id)}
                            className="block w-full truncate px-2 text-left text-[11px] text-sky-600 dark:text-sky-400"
                          >
                            メモ: {set.notes}
                          </button>
                        ) : null}

                        {/* PRバッジ / 対応セットの前回ヒント / EMOM作業時間 */}
                        {(prBadges || prevMatchingSet || typeof set.workDurationSeconds === 'number') && (
                          <div className="flex flex-wrap items-center justify-between gap-1 px-2 text-[11px] text-slate-400">
                            <div className="flex flex-wrap items-center gap-1.5">
                              {prBadges && (
                                <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold text-amber-600 dark:text-amber-300">
                                  <Trophy className="h-3 w-3" />
                                  NEW PR! {prBadges.join('・')}
                                </span>
                              )}
                              {prevMatchingSet && (
                                <span>
                                  前回 #{idx + 1}:{' '}
                                  {isBodyweight && prevMatchingSet.weight === 0
                                    ? `自重×${prevMatchingSet.reps}`
                                    : `${prevMatchingSet.weight}${prevMatchingSet.weightUnit}×${prevMatchingSet.reps}`}
                                </span>
                              )}
                            </div>
                            {typeof set.workDurationSeconds === 'number' && (
                              <span className="text-violet-500 dark:text-violet-300">
                                作業 {set.workDurationSeconds}秒
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}

                  <button
                    type="button"
                    onClick={() => handleAddSet(entry)}
                    className="mt-1 flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-slate-300 py-2 text-xs font-semibold text-slate-600 hover:border-emerald-500 hover:text-emerald-600 dark:border-slate-700 dark:text-slate-300"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    セットを追加
                  </button>

                  {/* 種目メモ */}
                  <input
                    type="text"
                    value={entry.notes}
                    onChange={(e) => {
                      const val = e.target.value;
                      void updateEntry(entry.id, (ent) => ({ ...ent, notes: val }));
                    }}
                    placeholder="この種目のメモ（フォーム・体感など）"
                    className="mt-1 w-full rounded-xl bg-slate-50 px-3 py-2 text-xs outline-none placeholder:text-slate-400 focus:ring-1 focus:ring-emerald-500 dark:bg-slate-800/70"
                  />
                </div>
              </section>
            );
          })}

          {/* セッション全体メモ */}
          <div className="rounded-2xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
            <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400">
              今日のトレーニング全体メモ
            </label>
            <textarea
              rows={2}
              value={currentWorkout.notes}
              onChange={(e) => {
                const val = e.target.value;
                void persistWorkout({ ...currentWorkout, notes: val });
              }}
              placeholder="コンディション、睡眠、気づきなど..."
              className="mt-1.5 w-full resize-none rounded-xl bg-slate-50 p-2.5 text-sm outline-none focus:ring-1 focus:ring-emerald-500 dark:bg-slate-800/70"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setPickerOpen(true)}
              className="flex items-center justify-center gap-2 rounded-2xl bg-emerald-600 py-3.5 text-sm font-bold text-white shadow hover:bg-emerald-500"
            >
              <Plus className="h-4 w-4" />
              種目を追加
            </button>
            <button
              type="button"
              onClick={() => setTemplateOpen(true)}
              className="flex items-center justify-center gap-2 rounded-2xl border border-slate-300 bg-white py-3.5 text-sm font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <Layers className="h-4 w-4 text-emerald-500" />
              テンプレート
            </button>
          </div>
        </div>
      )}

      <ExercisePickerModal
        open={pickerOpen}
        exercises={exercises}
        onClose={() => setPickerOpen(false)}
        onSelect={handleAddExercise}
        onCreateExercise={upsertExercise}
      />

      <TemplateModal
        open={templateOpen}
        templates={templates}
        exercises={exercises}
        currentWorkout={currentWorkout}
        weightUnit={settings.weightUnit}
        onClose={() => setTemplateOpen(false)}
        onApplyTemplate={handleApplyTemplate}
        onSaveTemplate={upsertTemplate}
        onDeleteTemplate={removeTemplate}
        onCreateExercise={upsertExercise}
      />
    </div>
  );
};
