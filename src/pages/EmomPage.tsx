import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Eye,
  History,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Save,
  Square,
  Timer,
  Trash2,
} from 'lucide-react';
import { ExercisePickerModal } from '../components/ExercisePickerModal';
import { useAppData } from '../context/AppDataContext';
import { BODY_PART_LABELS } from '../data/defaultExercises';
import type { EmomTimerController } from '../hooks/useEmomTimer';
import { useWakeLock } from '../hooks/useWakeLock';
import type { EmomPlan, EmomSlotConfig, Exercise, Workout, WorkoutEntry, WorkoutSet } from '../types/workout';
import { formatSeconds, formatShortDate, toLocalDateString } from '../utils/dateUtils';
import {
  findLastEmomPlanFromWorkouts,
  findPreviousExerciseRecord,
  formatSetsCompact,
  generateId,
} from '../utils/workoutUtils';

interface EmomPageProps {
  timer: EmomTimerController;
  onSavedWorkout: (dateStr: string) => void;
}

const INTERVAL_PRESETS = [
  { label: '60秒 (EMOM)', seconds: 60 },
  { label: '90秒', seconds: 90 },
  { label: '2分 (E2MOM)', seconds: 120 },
  { label: '3分 (E3MOM)', seconds: 180 },
];

const ROUND_PRESETS = [10, 15, 20, 25, 30];

export const EmomPage: React.FC<EmomPageProps> = ({ timer, onSavedWorkout }) => {
  const {
    exercises,
    workouts,
    settings,
    lastEmomPlan,
    upsertWorkout,
    upsertExercise,
    persistLastEmomPlan,
  } = useAppData();

  const [intervalSeconds, setIntervalSeconds] = useState(60);
  const [totalRounds, setTotalRounds] = useState(10);
  const [slots, setSlots] = useState<EmomSlotConfig[]>([]);
  const [loadedFromPrevious, setLoadedFromPrevious] = useState(false);
  const initializedRef = useRef(false);

  const [pickerOpen, setPickerOpen] = useState(false);
  const [emomNotes, setEmomNotes] = useState('');
  const [saving, setSaving] = useState(false);

  // 前回やった EMOM 構成を自動復元（保存済みプラン -> 過去EMOM記録 -> 初回デフォルトの優先順）
  const previousPlan = useMemo<EmomPlan | null>(() => {
    if (lastEmomPlan && lastEmomPlan.slots.length > 0) return lastEmomPlan;
    return findLastEmomPlanFromWorkouts(workouts, exercises);
  }, [lastEmomPlan, workouts, exercises]);

  useEffect(() => {
    if (initializedRef.current) return;
    if (previousPlan && previousPlan.slots.length > 0) {
      setIntervalSeconds(previousPlan.intervalSeconds);
      setTotalRounds(previousPlan.totalRounds);
      setSlots(previousPlan.slots.map((s) => ({ ...s, id: generateId() })));
      setLoadedFromPrevious(true);
      initializedRef.current = true;
      return;
    }
    if (exercises.length > 0) {
      const first =
        exercises.find((e) => e.id === 'ex_push_up') ?? exercises.find((e) => !e.archived);
      if (first) {
        setSlots([
          {
            id: generateId(),
            exerciseId: first.id,
            exerciseName: first.name,
            bodyPart: first.bodyPart,
            isBodyweight: first.isBodyweight,
            targetWeight: first.isBodyweight ? 0 : 20,
            targetReps: 10,
          },
        ]);
      }
      initializedRef.current = true;
    }
  }, [previousPlan, exercises]);

  // EMOM 稼働中（カウントダウン・実行中）は画面スリープを防止
  const isWakeLockWanted = timer.phase === 'countdown' || timer.phase === 'running';
  const wakeLock = useWakeLock(isWakeLockWanted);

  const handleAddSlot = (exercise: Exercise) => {
    const prev = findPreviousExerciseRecord(workouts, exercise.id);
    const firstSet = prev?.entry.sets[0];
    const nextSlot: EmomSlotConfig = {
      id: generateId(),
      exerciseId: exercise.id,
      exerciseName: exercise.name,
      bodyPart: exercise.bodyPart,
      isBodyweight: exercise.isBodyweight,
      targetWeight: firstSet ? firstSet.weight : exercise.isBodyweight ? 0 : 20,
      targetReps: firstSet ? firstSet.reps : 10,
    };
    setSlots((prevSlots) => [...prevSlots, nextSlot]);
  };

  const handleUpdateSlot = (slotId: string, patch: Partial<EmomSlotConfig>) => {
    setSlots((prev) => prev.map((s) => (s.id === slotId ? { ...s, ...patch } : s)));
  };

  const handleRemoveSlot = (slotId: string) => {
    setSlots((prev) => prev.filter((s) => s.id !== slotId));
  };

  const handleStart = () => {
    if (slots.length === 0) return;
    setEmomNotes('');
    const planToRun: EmomPlan = {
      intervalSeconds: Math.max(10, intervalSeconds),
      totalRounds: Math.max(1, totalRounds),
      slots,
    };
    void persistLastEmomPlan(planToRun);
    timer.startSession(planToRun);
  };

  const handleSaveToWorkout = async () => {
    if (!timer.plan || saving) return;
    setSaving(true);
    try {
      const today = toLocalDateString();
      const now = new Date().toISOString();
      const existingWorkout = workouts.find((w) => w.date === today);
      const sessionId = generateId();

      const newEntries: WorkoutEntry[] = [];
      timer.plan.slots.forEach((slot, slotIndex) => {
        const slotRounds = timer.rounds.filter((r) => r.slotIndex === slotIndex);
        if (slotRounds.length === 0) return;

        const sets: WorkoutSet[] = slotRounds.map((r, idx) => ({
          id: generateId(),
          order: idx,
          weight: r.weight,
          weightUnit: settings.weightUnit,
          reps: r.reps,
          setType: 'working',
          completed: r.completed,
          roundNumber: r.roundNumber,
          workDurationSeconds: r.workDurationSeconds,
          completedAt: r.completedAt,
        }));

        newEntries.push({
          id: generateId(),
          exerciseId: slot.exerciseId,
          exerciseNameSnapshot: slot.exerciseName,
          bodyPartSnapshot: slot.bodyPart,
          order: (existingWorkout?.entries.length ?? 0) + newEntries.length,
          mode: 'emom',
          emom: {
            sessionId,
            intervalSeconds: timer.plan!.intervalSeconds,
            totalRounds: timer.plan!.totalRounds,
            slotIndex,
            totalSlots: timer.plan!.slots.length,
          },
          notes: emomNotes.trim(),
          sets,
        });
      });

      const nextWorkout: Workout = existingWorkout
        ? {
            ...existingWorkout,
            entries: [...existingWorkout.entries, ...newEntries],
            updatedAt: now,
          }
        : {
            id: generateId(),
            date: today,
            startedAt: timer.startedAt ?? now,
            finishedAt: now,
            notes: '',
            entries: newEntries,
            createdAt: now,
            updatedAt: now,
          };

      await persistLastEmomPlan(timer.plan);
      await upsertWorkout(nextWorkout);
      timer.resetToSetup();
      onSavedWorkout(today);
    } finally {
      setSaving(false);
    }
  };

  // --- フェーズ1: セットアップ画面 ---
  if (timer.phase === 'setup') {
    const totalDurationSec = intervalSeconds * totalRounds;
    return (
      <div className="space-y-4">
        <div className="rounded-2xl border border-violet-500/30 bg-violet-500/10 p-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-base font-bold text-violet-700 dark:text-violet-300">
              <Timer className="h-5 w-5" />
              EMOM モード
            </div>
            {loadedFromPrevious && (
              <span className="rounded-full bg-violet-500/20 px-2.5 py-0.5 text-[11px] font-bold text-violet-700 dark:text-violet-300">
                前回の種目を復元
              </span>
            )}
          </div>
          <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
            毎分（または設定間隔ごと）の 00 秒にスタートして目標回数をこなし、残りの秒数が休憩になります。
            種目を複数追加すると 1 ラウンドごとに順番にローテーションします。
          </p>
        </div>

        {/* 間隔 & ラウンド設定 */}
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div>
            <label className="text-xs font-bold text-slate-500 dark:text-slate-400">
              1ラウンドの間隔
            </label>
            <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {INTERVAL_PRESETS.map((p) => (
                <button
                  key={p.seconds}
                  type="button"
                  onClick={() => setIntervalSeconds(p.seconds)}
                  className={`rounded-xl border py-2 text-xs font-bold transition ${
                    intervalSeconds === p.seconds
                      ? 'border-emerald-500 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                      : 'border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
            <div className="mt-2 flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 text-xs dark:bg-slate-800/70">
              <span className="text-slate-500 dark:text-slate-400">間隔調整（±10秒）</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIntervalSeconds((s) => Math.max(10, s - 10))}
                  className="rounded-lg bg-slate-200 px-2.5 py-1 font-bold dark:bg-slate-700"
                >
                  -10s
                </button>
                <span className="w-12 text-center font-mono text-sm font-bold">{intervalSeconds}s</span>
                <button
                  type="button"
                  onClick={() => setIntervalSeconds((s) => Math.min(600, s + 10))}
                  className="rounded-lg bg-slate-200 px-2.5 py-1 font-bold dark:bg-slate-700"
                >
                  +10s
                </button>
              </div>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-slate-500 dark:text-slate-400">
                総ラウンド数
              </label>
              <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                合計 {formatSeconds(totalDurationSec)}
              </span>
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {ROUND_PRESETS.map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setTotalRounds(r)}
                  className={`flex-1 rounded-xl border py-2 text-xs font-bold ${
                    totalRounds === r
                      ? 'border-emerald-500 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                      : 'border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  {r}R
                </button>
              ))}
            </div>
            <div className="mt-2 flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 text-xs dark:bg-slate-800/70">
              <span className="text-slate-500 dark:text-slate-400">ラウンド数微調整</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setTotalRounds((r) => Math.max(1, r - 1))}
                  className="rounded-lg bg-slate-200 px-2.5 py-1 font-bold dark:bg-slate-700"
                >
                  -1
                </button>
                <span className="w-12 text-center font-mono text-sm font-bold">{totalRounds}R</span>
                <button
                  type="button"
                  onClick={() => setTotalRounds((r) => Math.min(60, r + 1))}
                  className="rounded-lg bg-slate-200 px-2.5 py-1 font-bold dark:bg-slate-700"
                >
                  +1
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* 種目スロット設定 */}
        <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold">種目リスト（ローテーション順）</h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {slots.length <= 1
                  ? '毎ラウンド同じ種目を行います'
                  : `${slots.length}種目を1ラウンドごとに交互に行います`}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setPickerOpen(true)}
              className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-500"
            >
              <Plus className="h-3.5 w-3.5" />
              種目追加
            </button>
          </div>

          {slots.length === 0 ? (
            <p className="py-4 text-center text-xs text-slate-500">
              EMOM で実施する種目を 1 つ以上追加してください
            </p>
          ) : (
            <div className="space-y-2.5">
              {slots.map((slot, idx) => {
                const prev = findPreviousExerciseRecord(workouts, slot.exerciseId);
                return (
                  <div
                    key={slot.id}
                    className="rounded-xl border border-slate-200 bg-slate-50/80 p-3 dark:border-slate-800 dark:bg-slate-800/50"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="rounded bg-violet-500/20 px-1.5 py-0.5 text-[10px] font-bold text-violet-600 dark:text-violet-300">
                            {slots.length > 1 ? `枠 ${idx + 1}` : '毎分'}
                          </span>
                          <span className="text-sm font-bold">{slot.exerciseName}</span>
                          <span className="text-[11px] text-slate-400">
                            {BODY_PART_LABELS[slot.bodyPart]}
                          </span>
                        </div>
                        {prev && (
                          <div className="mt-1 flex items-center gap-1 text-[11px] text-emerald-600 dark:text-emerald-400">
                            <History className="h-3 w-3 shrink-0" />
                            <span className="truncate">
                              前回 ({formatShortDate(prev.date)}): {formatSetsCompact(prev.entry.sets, slot.isBodyweight)}
                            </span>
                          </div>
                        )}
                      </div>
                      {slots.length > 1 && (
                        <button
                          type="button"
                          aria-label="スロット削除"
                          onClick={() => handleRemoveSlot(slot.id)}
                          className="rounded-lg p-1 text-slate-400 hover:text-rose-500"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>

                    <div className="mt-2.5 grid grid-cols-2 gap-2">
                      <div>
                        <label className="text-[11px] text-slate-500 dark:text-slate-400">
                          {slot.isBodyweight ? `目標荷重 (${settings.weightUnit})` : `目標重量 (${settings.weightUnit})`}
                        </label>
                        <input
                          type="number"
                          inputMode="decimal"
                          step="1"
                          min="0"
                          value={slot.targetWeight}
                          onChange={(e) => {
                            const v = parseFloat(e.target.value);
                            handleUpdateSlot(slot.id, { targetWeight: Number.isNaN(v) ? 0 : Math.max(0, v) });
                          }}
                          className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm font-bold tabular-nums dark:border-slate-700 dark:bg-slate-900"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] text-slate-500 dark:text-slate-400">
                          目標回数 (reps)
                        </label>
                        <input
                          type="number"
                          inputMode="numeric"
                          min="1"
                          value={slot.targetReps}
                          onChange={(e) => {
                            const v = parseInt(e.target.value, 10);
                            handleUpdateSlot(slot.id, { targetReps: Number.isNaN(v) ? 1 : Math.max(1, v) });
                          }}
                          className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm font-bold tabular-nums dark:border-slate-700 dark:bg-slate-900"
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <button
          type="button"
          disabled={slots.length === 0}
          onClick={handleStart}
          className="flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-600 py-4 text-base font-bold text-white shadow-lg hover:bg-emerald-500 disabled:opacity-40"
        >
          <Play className="h-5 w-5" />
          EMOM を開始する（{formatSeconds(totalDurationSec)}）
        </button>

        <ExercisePickerModal
          open={pickerOpen}
          exercises={exercises}
          onClose={() => setPickerOpen(false)}
          onSelect={handleAddSlot}
          onCreateExercise={upsertExercise}
          title="EMOM に追加する種目"
        />
      </div>
    );
  }

  // --- フェーズ2: 開始前 3-2-1 カウントダウン ---
  if (timer.phase === 'countdown') {
    const firstRound = timer.rounds[0];
    return (
      <div className="flex min-h-[65vh] flex-col items-center justify-center rounded-3xl border border-slate-200 bg-white p-6 text-center dark:border-slate-800 dark:bg-slate-900">
        <div className="text-sm font-bold uppercase tracking-widest text-emerald-500">
          GET READY
        </div>
        <div className="my-6 font-mono text-8xl font-black text-emerald-500 tabular-nums">
          {timer.countdownSeconds}
        </div>
        {firstRound && (
          <div className="space-y-1">
            <div className="text-xs text-slate-400">最初の種目（Round 1）</div>
            <div className="text-xl font-bold">{firstRound.exerciseName}</div>
            <div className="text-sm font-semibold text-slate-500 dark:text-slate-300">
              {firstRound.weight > 0 ? `${firstRound.weight}${settings.weightUnit} × ` : ''}
              {firstRound.reps} 回
            </div>
          </div>
        )}
        <button
          type="button"
          onClick={timer.resetToSetup}
          className="mt-8 rounded-xl border border-slate-300 px-5 py-2.5 text-xs font-semibold text-slate-500 dark:border-slate-700 dark:text-slate-300"
        >
          キャンセル
        </button>
      </div>
    );
  }

  // --- フェーズ3: 実行中 / 一時停止中 ---
  if (timer.phase === 'running' || timer.phase === 'paused') {
    const currentRecord = timer.rounds[timer.currentRound - 1];
    const nextRecord = timer.rounds[timer.currentRound] ?? null;
    const intervalMs = (timer.plan?.intervalSeconds ?? 60) * 1000;
    const pct = Math.min(100, Math.max(0, (timer.roundRemainingMs / intervalMs) * 100));
    const isWarning = timer.roundRemainingSeconds <= 3;

    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900">
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">ラウンド</div>
            <div className="font-mono text-xl font-black">
              {timer.currentRound}
              <span className="text-sm font-normal text-slate-400"> / {timer.plan?.totalRounds}</span>
            </div>
          </div>
          <div className="text-center">
            {wakeLock.isLocked && (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                <Eye className="h-3 w-3" />
                スリープ防止中
              </span>
            )}
          </div>
          <div className="text-right">
            <div className="text-xs text-slate-500 dark:text-slate-400">全体残り</div>
            <div className="font-mono text-lg font-bold tabular-nums">
              {formatSeconds(timer.totalRemainingSeconds)}
            </div>
          </div>
        </div>

        <div
          className={`rounded-3xl border p-6 text-center transition-colors ${
            currentRecord?.completed
              ? 'border-emerald-500/50 bg-emerald-500/10'
              : isWarning
                ? 'border-amber-500 bg-amber-500/10'
                : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'
          }`}
        >
          <div className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            {timer.phase === 'paused'
              ? '一時停止中'
              : currentRecord?.completed
                ? `完了！（作業 ${currentRecord.workDurationSeconds ?? 0}秒）— 次のラウンドまで休憩`
                : 'WORK — 目標回数をこなしてください'}
          </div>

          <div
            className={`my-3 font-mono text-7xl font-black tabular-nums ${
              isWarning
                ? 'text-amber-500'
                : currentRecord?.completed
                  ? 'text-emerald-500'
                  : 'text-slate-900 dark:text-white'
            }`}
          >
            {formatSeconds(timer.roundRemainingSeconds)}
          </div>

          <div className="mx-auto h-2.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
            <div
              className={`h-full transition-all duration-150 ${
                currentRecord?.completed
                  ? 'bg-emerald-500'
                  : isWarning
                    ? 'bg-amber-500'
                    : 'bg-violet-500'
              }`}
              style={{ width: `${pct}%` }}
            />
          </div>

          {currentRecord && (
            <div className="mt-5 space-y-1">
              <div className="text-2xl font-black">{currentRecord.exerciseName}</div>
              <div className="text-lg font-bold text-emerald-600 dark:text-emerald-400">
                {currentRecord.weight > 0 ? `${currentRecord.weight}${settings.weightUnit} × ` : ''}
                {currentRecord.reps} 回
              </div>
            </div>
          )}

          {currentRecord && (
            <div className="mt-6">
              {!currentRecord.completed ? (
                <button
                  type="button"
                  onClick={timer.markCurrentRoundDone}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-600 py-4 text-lg font-bold text-white shadow-lg hover:bg-emerald-500 active:scale-[0.99]"
                >
                  <CheckCircle2 className="h-6 w-6" />
                  Round {timer.currentRound} 完了！
                </button>
              ) : (
                <div className="space-y-2 rounded-2xl bg-white/70 p-3 dark:bg-slate-900/70">
                  <div className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                    このラウンドの実績を微調整（任意）
                  </div>
                  <div className="flex items-center justify-center gap-4">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs text-slate-400">回数</span>
                      <button
                        type="button"
                        onClick={() =>
                          timer.updateRoundRecord(currentRecord.roundNumber, {
                            reps: Math.max(0, currentRecord.reps - 1),
                          })
                        }
                        className="rounded-lg bg-slate-200 px-2.5 py-1 text-sm font-bold dark:bg-slate-800"
                      >
                        -
                      </button>
                      <span className="w-8 font-mono text-base font-bold">{currentRecord.reps}</span>
                      <button
                        type="button"
                        onClick={() =>
                          timer.updateRoundRecord(currentRecord.roundNumber, {
                            reps: currentRecord.reps + 1,
                          })
                        }
                        className="rounded-lg bg-slate-200 px-2.5 py-1 text-sm font-bold dark:bg-slate-800"
                      >
                        +
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {nextRecord && (
          <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm dark:border-slate-800 dark:bg-slate-900/60">
            <span className="text-xs font-bold text-slate-400">NEXT (Round {nextRecord.roundNumber})</span>
            <span className="font-bold">
              {nextRecord.exerciseName}{' '}
              <span className="text-emerald-600 dark:text-emerald-400">
                {nextRecord.weight > 0 ? `${nextRecord.weight}${settings.weightUnit}×` : ''}
                {nextRecord.reps}回
              </span>
            </span>
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          {timer.phase === 'running' ? (
            <button
              type="button"
              onClick={timer.pauseSession}
              className="flex items-center justify-center gap-2 rounded-2xl border border-amber-500/40 bg-amber-500/15 py-3.5 text-sm font-bold text-amber-600 dark:text-amber-300"
            >
              <Pause className="h-4 w-4" />
              一時停止
            </button>
          ) : (
            <button
              type="button"
              onClick={timer.resumeSession}
              className="flex items-center justify-center gap-2 rounded-2xl bg-emerald-600 py-3.5 text-sm font-bold text-white"
            >
              <Play className="h-4 w-4" />
              再開する
            </button>
          )}
          <button
            type="button"
            onClick={timer.finishEarly}
            className="flex items-center justify-center gap-2 rounded-2xl border border-slate-300 bg-white py-3.5 text-sm font-bold text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <Square className="h-4 w-4" />
            終了して記録へ
          </button>
        </div>
      </div>
    );
  }

  // --- フェーズ4: 完了サマリー＆記録へ保存 ---
  const completedCount = timer.rounds.filter((r) => r.completed).length;

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-emerald-500/40 bg-emerald-500/10 p-5 text-center">
        <div className="text-xs font-bold uppercase tracking-widest text-emerald-600 dark:text-emerald-400">
          EMOM FINISHED
        </div>
        <div className="mt-1 text-2xl font-black">お疲れさまでした！</div>
        <div className="mt-2 text-sm font-semibold text-slate-600 dark:text-slate-300">
          完了ラウンド：{completedCount} / {timer.rounds.length}
          {timer.plan && `（間隔 ${timer.plan.intervalSeconds}秒）`}
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-sm font-bold">各ラウンドの実績確認</h3>
          <button
            type="button"
            onClick={() => {
              timer.rounds.forEach((r) => {
                if (!r.completed) {
                  timer.updateRoundRecord(r.roundNumber, { completed: true });
                }
              });
            }}
            className="text-xs font-semibold text-emerald-600 hover:underline dark:text-emerald-400"
          >
            すべて完了にする
          </button>
        </div>

        <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
          {timer.rounds.map((r) => (
            <div
              key={r.roundNumber}
              className={`flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs ${
                r.completed
                  ? 'bg-emerald-500/10 dark:bg-emerald-500/15'
                  : 'bg-slate-50 dark:bg-slate-800/50'
              }`}
            >
              <button
                type="button"
                onClick={() => timer.updateRoundRecord(r.roundNumber, { completed: !r.completed })}
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                  r.completed
                    ? 'bg-emerald-600 text-white'
                    : 'border border-slate-300 bg-white text-slate-400 dark:border-slate-700 dark:bg-slate-900'
                }`}
              >
                <Check className="h-3.5 w-3.5" />
              </button>

              <div className="min-w-0 flex-1">
                <div className="truncate font-bold">
                  R{r.roundNumber}: {r.exerciseName}
                </div>
                {typeof r.workDurationSeconds === 'number' && (
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    作業 {r.workDurationSeconds}秒
                  </div>
                )}
              </div>

              <div className="flex items-center gap-1.5">
                <input
                  type="number"
                  inputMode="decimal"
                  step="1"
                  min="0"
                  aria-label={`R${r.roundNumber} 重量`}
                  value={r.weight}
                  onChange={(e) => {
                    const val = parseFloat(e.target.value);
                    timer.updateRoundRecord(r.roundNumber, {
                      weight: Number.isNaN(val) ? 0 : Math.max(0, val),
                    });
                  }}
                  className="w-14 rounded-lg border border-slate-200 bg-white px-1.5 py-1 text-center font-bold tabular-nums dark:border-slate-700 dark:bg-slate-900"
                />
                <span className="text-[10px] text-slate-400">{settings.weightUnit}</span>
                <input
                  type="number"
                  inputMode="numeric"
                  min="0"
                  aria-label={`R${r.roundNumber} 回数`}
                  value={r.reps}
                  onChange={(e) => {
                    const val = parseInt(e.target.value, 10);
                    timer.updateRoundRecord(r.roundNumber, {
                      reps: Number.isNaN(val) ? 0 : Math.max(0, val),
                    });
                  }}
                  className="w-12 rounded-lg border border-slate-200 bg-white px-1.5 py-1 text-center font-bold tabular-nums dark:border-slate-700 dark:bg-slate-900"
                />
                <span className="text-[10px] text-slate-400">回</span>
              </div>
            </div>
          ))}
        </div>

        <input
          type="text"
          value={emomNotes}
          onChange={(e) => setEmomNotes(e.target.value)}
          placeholder="EMOM のメモ（例: 後半きつかったが完走）"
          className="mt-3 w-full rounded-xl bg-slate-50 px-3 py-2 text-xs outline-none focus:ring-1 focus:ring-emerald-500 dark:bg-slate-800/70"
        />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={timer.resetToSetup}
          className="flex items-center justify-center gap-2 rounded-2xl border border-slate-300 bg-white py-3.5 text-sm font-bold text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
        >
          <RotateCcw className="h-4 w-4" />
          保存せず戻る
        </button>
        <button
          type="button"
          disabled={saving}
          onClick={handleSaveToWorkout}
          className="flex items-center justify-center gap-2 rounded-2xl bg-emerald-600 py-3.5 text-sm font-bold text-white shadow hover:bg-emerald-500 disabled:opacity-50"
        >
          <Save className="h-4 w-4" />
          {saving ? '保存中...' : '今日の記録に保存'}
        </button>
      </div>
    </div>
  );
};
