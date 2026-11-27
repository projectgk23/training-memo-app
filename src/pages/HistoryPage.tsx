import React, { useMemo, useState } from 'react';
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  List,
  NotebookPen,
  Timer,
  Trash2,
} from 'lucide-react';
import { useAppData } from '../context/AppDataContext';
import { BODY_PART_LABELS } from '../data/defaultExercises';
import type { Workout } from '../types/workout';
import { formatDateJapanese, getCalendarDays, toLocalDateString } from '../utils/dateUtils';
import { calculateWorkoutSummary, formatSetsCompact } from '../utils/workoutUtils';

interface HistoryPageProps {
  onOpenDateInRecord: (dateStr: string) => void;
}

const WEEKDAYS = ['日', '月', '火', '水', '木', '金', '土'];

export const HistoryPage: React.FC<HistoryPageProps> = ({ onOpenDateInRecord }) => {
  const { workouts, exercises, settings, removeWorkout } = useAppData();
  const today = new Date();
  const [viewMode, setViewMode] = useState<'calendar' | 'list'>('calendar');
  const [year, setYear] = useState(today.getFullYear());
  const [monthIndex, setMonthIndex] = useState(today.getMonth());
  const [selectedDate, setSelectedDate] = useState(toLocalDateString(today));
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const exerciseMap = useMemo(() => {
    const map = new Map(exercises.map((e) => [e.id, e]));
    return map;
  }, [exercises]);

  const workoutByDate = useMemo(() => {
    const map = new Map<string, Workout>();
    for (const w of workouts) {
      if (w.entries.length > 0 && !map.has(w.date)) {
        map.set(w.date, w);
      }
    }
    return map;
  }, [workouts]);

  const calendarDays = useMemo(() => getCalendarDays(year, monthIndex), [year, monthIndex]);
  const selectedWorkout = workoutByDate.get(selectedDate) ?? null;

  const nonEmptyWorkouts = useMemo(
    () => workouts.filter((w) => w.entries.length > 0),
    [workouts],
  );

  const handleShiftMonth = (delta: number) => {
    const dt = new Date(year, monthIndex + delta, 1);
    setYear(dt.getFullYear());
    setMonthIndex(dt.getMonth());
  };

  const renderWorkoutDetailCard = (workout: Workout) => {
    const summary = calculateWorkoutSummary(workout);
    return (
      <div
        key={workout.id}
        className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-base font-bold">{formatDateJapanese(workout.date)}</h3>
              {summary.hasEmom && (
                <span className="inline-flex items-center gap-1 rounded-md bg-violet-500/15 px-1.5 py-0.5 text-[11px] font-bold text-violet-600 dark:text-violet-300">
                  <Timer className="h-3 w-3" />
                  EMOM
                </span>
              )}
            </div>
            <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {summary.exerciseCount}種目 ・ 完了 {summary.completedSets}/{summary.totalSets}セット ・ 総ボリューム{' '}
              {Math.round(summary.totalVolume).toLocaleString()}
              {settings.weightUnit}
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onOpenDateInRecord(workout.date)}
              className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-500"
            >
              <NotebookPen className="h-3.5 w-3.5" />
              編集
            </button>
            {confirmDeleteId === workout.id ? (
              <button
                type="button"
                onClick={async () => {
                  await removeWorkout(workout.id);
                  setConfirmDeleteId(null);
                }}
                className="rounded-xl bg-rose-600 px-2.5 py-1.5 text-xs font-bold text-white"
              >
                本当に削除
              </button>
            ) : (
              <button
                type="button"
                aria-label="記録を削除"
                onClick={() => setConfirmDeleteId(workout.id)}
                className="rounded-xl p-1.5 text-slate-400 hover:bg-rose-500/10 hover:text-rose-500"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        <div className="mt-3 space-y-2.5">
          {workout.entries.map((entry) => {
            const ex = exerciseMap.get(entry.exerciseId);
            return (
              <div
                key={entry.id}
                className="rounded-xl bg-slate-50 px-3 py-2 dark:bg-slate-800/60"
              >
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-sm font-bold">
                    {ex?.name ?? entry.exerciseNameSnapshot}
                  </span>
                  <span className="text-[11px] text-slate-400">
                    {BODY_PART_LABELS[ex?.bodyPart ?? entry.bodyPartSnapshot]}
                  </span>
                  {entry.mode === 'emom' && entry.emom && (
                    <span className="rounded bg-violet-500/15 px-1.5 py-0.5 text-[10px] font-bold text-violet-600 dark:text-violet-300">
                      EMOM {entry.emom.intervalSeconds}s×{entry.emom.totalRounds}R
                    </span>
                  )}
                </div>
                <div className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                  {formatSetsCompact(entry.sets, ex?.isBodyweight ?? false)}
                </div>
                {entry.sets.some((s) => s.notes) && (
                  <div className="mt-1 space-y-0.5 text-[11px] text-sky-600 dark:text-sky-400">
                    {entry.sets.map(
                      (s, i) =>
                        s.notes && (
                          <div key={s.id}>
                            #{i + 1} メモ: {s.notes}
                          </div>
                        ),
                    )}
                  </div>
                )}
                {entry.notes && (
                  <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                    メモ: {entry.notes}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {workout.notes && (
          <div className="mt-3 border-t border-slate-100 pt-2.5 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
            全体メモ: {workout.notes}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {/* ビュー切替 */}
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold">トレーニング履歴</h2>
        <div className="flex rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-slate-900">
          <button
            type="button"
            onClick={() => setViewMode('calendar')}
            className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-bold ${
              viewMode === 'calendar'
                ? 'bg-emerald-600 text-white'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <CalendarDays className="h-3.5 w-3.5" />
            カレンダー
          </button>
          <button
            type="button"
            onClick={() => setViewMode('list')}
            className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-bold ${
              viewMode === 'list'
                ? 'bg-emerald-600 text-white'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <List className="h-3.5 w-3.5" />
            一覧 ({nonEmptyWorkouts.length})
          </button>
        </div>
      </div>

      {viewMode === 'calendar' ? (
        <>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-3 flex items-center justify-between">
              <button
                type="button"
                aria-label="前の月"
                onClick={() => handleShiftMonth(-1)}
                className="rounded-xl p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <div className="text-base font-bold">
                {year}年 {monthIndex + 1}月
              </div>
              <button
                type="button"
                aria-label="次の月"
                onClick={() => handleShiftMonth(1)}
                className="rounded-xl p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            </div>

            <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-bold text-slate-400">
              {WEEKDAYS.map((w) => (
                <div key={w} className="py-1">
                  {w}
                </div>
              ))}
            </div>

            <div className="mt-1 grid grid-cols-7 gap-1">
              {calendarDays.map((cell) => {
                const workout = workoutByDate.get(cell.dateStr);
                const hasEmom = workout?.entries.some((e) => e.mode === 'emom');
                const isSelected = cell.dateStr === selectedDate;
                const isToday = cell.dateStr === toLocalDateString();

                return (
                  <button
                    key={cell.dateStr}
                    type="button"
                    onClick={() => {
                      setSelectedDate(cell.dateStr);
                      setConfirmDeleteId(null);
                    }}
                    className={`relative flex h-11 flex-col items-center justify-center rounded-xl text-sm font-semibold transition ${
                      isSelected
                        ? 'bg-emerald-600 text-white'
                        : isToday
                          ? 'border border-emerald-500/60 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                          : cell.isCurrentMonth
                            ? 'hover:bg-slate-100 dark:hover:bg-slate-800'
                            : 'text-slate-400/50'
                    }`}
                  >
                    <span>{cell.day}</span>
                    {workout && (
                      <span className="mt-0.5 flex gap-0.5">
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            isSelected ? 'bg-white' : 'bg-emerald-500'
                          }`}
                        />
                        {hasEmom && (
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              isSelected ? 'bg-violet-200' : 'bg-violet-500'
                            }`}
                          />
                        )}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {selectedWorkout ? (
            renderWorkoutDetailCard(selectedWorkout)
          ) : (
            <div className="rounded-2xl border border-dashed border-slate-300 p-6 text-center dark:border-slate-700">
              <div className="text-sm font-semibold text-slate-600 dark:text-slate-300">
                {formatDateJapanese(selectedDate)} の記録はありません
              </div>
              <button
                type="button"
                onClick={() => onOpenDateInRecord(selectedDate)}
                className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-500"
              >
                <NotebookPen className="h-3.5 w-3.5" />
                この日の記録を作成
              </button>
            </div>
          )}
        </>
      ) : nonEmptyWorkouts.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500 dark:border-slate-700">
          まだ記録がありません
        </div>
      ) : (
        <div className="space-y-3">{nonEmptyWorkouts.map((w) => renderWorkoutDetailCard(w))}</div>
      )}
    </div>
  );
};
