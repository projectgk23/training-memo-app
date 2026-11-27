import React, { useState } from 'react';
import { BookmarkPlus, Layers, Play, Plus, Trash2, X } from 'lucide-react';
import { BODY_PART_LABELS } from '../data/defaultExercises';
import type {
  Exercise,
  TemplateExerciseItem,
  WeightUnit,
  Workout,
  WorkoutTemplate,
} from '../types/workout';
import { generateId } from '../utils/workoutUtils';
import { ExercisePickerModal } from './ExercisePickerModal';

interface TemplateModalProps {
  open: boolean;
  templates: WorkoutTemplate[];
  exercises: Exercise[];
  currentWorkout: Workout | null;
  weightUnit: WeightUnit;
  onClose: () => void;
  onApplyTemplate: (template: WorkoutTemplate) => Promise<void>;
  onSaveTemplate: (template: WorkoutTemplate) => Promise<void>;
  onDeleteTemplate: (id: string) => Promise<void>;
  onCreateExercise: (exercise: Exercise) => Promise<void>;
}

export const TemplateModal: React.FC<TemplateModalProps> = ({
  open,
  templates,
  exercises,
  currentWorkout,
  weightUnit,
  onClose,
  onApplyTemplate,
  onSaveTemplate,
  onDeleteTemplate,
  onCreateExercise,
}) => {
  const [mode, setMode] = useState<'list' | 'create'>('list');
  const [name, setName] = useState('');
  const [notes, setNotes] = useState('');
  const [items, setItems] = useState<TemplateExerciseItem[]>([]);
  const [pickerOpen, setPickerOpen] = useState(false);

  if (!open) return null;

  const startCreateEmpty = () => {
    setName('');
    setNotes('');
    setItems([]);
    setMode('create');
  };

  const startCreateFromCurrent = () => {
    if (!currentWorkout || currentWorkout.entries.length === 0) return;
    setName('');
    setNotes('');
    setItems(
      currentWorkout.entries.map((entry) => ({
        id: generateId(),
        exerciseId: entry.exerciseId,
        exerciseNameSnapshot: entry.exerciseNameSnapshot,
        bodyPartSnapshot: entry.bodyPartSnapshot,
        sets: entry.sets.map((s) => ({
          weight: s.weight,
          weightUnit: s.weightUnit,
          reps: s.reps,
          setType: s.setType,
        })),
      })),
    );
    setMode('create');
  };

  const handleAddExerciseItem = (ex: Exercise) => {
    const defaultWeight = ex.isBodyweight ? 0 : 20;
    setItems((prev) => [
      ...prev,
      {
        id: generateId(),
        exerciseId: ex.id,
        exerciseNameSnapshot: ex.name,
        bodyPartSnapshot: ex.bodyPart,
        sets: [
          { weight: defaultWeight, weightUnit, reps: 10, setType: 'working' },
          { weight: defaultWeight, weightUnit, reps: 10, setType: 'working' },
          { weight: defaultWeight, weightUnit, reps: 10, setType: 'working' },
        ],
      },
    ]);
  };

  const handleChangeSetCount = (itemId: string, delta: number) => {
    setItems((prev) =>
      prev.map((item) => {
        if (item.id !== itemId) return item;
        const nextCount = Math.max(1, Math.min(20, item.sets.length + delta));
        if (nextCount > item.sets.length) {
          const last = item.sets[item.sets.length - 1] ?? {
            weight: 0,
            weightUnit,
            reps: 10,
            setType: 'working' as const,
          };
          return { ...item, sets: [...item.sets, { ...last }] };
        }
        return { ...item, sets: item.sets.slice(0, nextCount) };
      }),
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed || items.length === 0) return;
    const now = new Date().toISOString();
    await onSaveTemplate({
      id: `tpl_${generateId()}`,
      name: trimmed,
      notes: notes.trim(),
      items,
      createdAt: now,
      updatedAt: now,
    });
    setMode('list');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-xs sm:items-center">
      <div className="flex max-h-[88vh] w-full max-w-xl flex-col rounded-t-3xl bg-white dark:bg-slate-900 sm:rounded-3xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <Layers className="h-5 w-5 text-emerald-500" />
            <h2 className="text-base font-bold">
              {mode === 'list' ? 'トレーニングテンプレート' : 'テンプレートを作成'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="閉じる"
            className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4">
          {mode === 'list' ? (
            <div className="space-y-3">
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {currentWorkout && currentWorkout.entries.length > 0 && (
                  <button
                    type="button"
                    onClick={startCreateFromCurrent}
                    className="flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2.5 text-xs font-bold text-white hover:bg-emerald-500"
                  >
                    <BookmarkPlus className="h-4 w-4" />
                    今日のメニューを保存
                  </button>
                )}
                <button
                  type="button"
                  onClick={startCreateEmpty}
                  className="flex items-center justify-center gap-1.5 rounded-xl border border-dashed border-emerald-500/60 px-3 py-2.5 text-xs font-bold text-emerald-600 hover:bg-emerald-500/10 dark:text-emerald-400"
                >
                  <Plus className="h-4 w-4" />
                  新規テンプレート作成
                </button>
              </div>

              {templates.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-300 p-8 text-center dark:border-slate-700">
                  <p className="text-sm font-semibold text-slate-600 dark:text-slate-300">
                    まだテンプレートがありません
                  </p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    「胸の日」「脚の日」などの定番メニューを保存すると、ワンタップで記録に展開できます
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {templates.map((tpl) => (
                    <div
                      key={tpl.id}
                      className="rounded-2xl border border-slate-200 bg-slate-50/80 p-3.5 dark:border-slate-800 dark:bg-slate-800/50"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-sm font-bold">{tpl.name}</div>
                          <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                            {tpl.items.length}種目・計{' '}
                            {tpl.items.reduce((sum, i) => sum + i.sets.length, 0)}セット
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={async () => {
                              await onApplyTemplate(tpl);
                              onClose();
                            }}
                            className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-500"
                          >
                            <Play className="h-3.5 w-3.5" />
                            適用
                          </button>
                          <button
                            type="button"
                            aria-label="テンプレート削除"
                            onClick={() => onDeleteTemplate(tpl.id)}
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/10 hover:text-rose-500"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>

                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {tpl.items.map((item) => (
                          <span
                            key={item.id}
                            className="rounded-lg bg-white px-2 py-0.5 text-[11px] text-slate-600 dark:bg-slate-900 dark:text-slate-300"
                          >
                            {item.exerciseNameSnapshot} × {item.sets.length}set
                          </span>
                        ))}
                      </div>
                      {tpl.notes && (
                        <div className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                          {tpl.notes}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label className="text-xs font-bold text-slate-500">テンプレート名</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="例: 胸・三頭の日 / Push Day"
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-500">種目リスト</label>
                  <button
                    type="button"
                    onClick={() => setPickerOpen(true)}
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-bold text-white"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    種目を追加
                  </button>
                </div>

                {items.length === 0 ? (
                  <p className="mt-2 rounded-xl border border-dashed border-slate-300 py-5 text-center text-xs text-slate-500 dark:border-slate-700">
                    種目を 1 つ以上追加してください
                  </p>
                ) : (
                  <div className="mt-2 space-y-2">
                    {items.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-800 dark:bg-slate-800/60"
                      >
                        <div className="min-w-0">
                          <div className="truncate text-sm font-bold">
                            {item.exerciseNameSnapshot}
                          </div>
                          <div className="text-[11px] text-slate-400">
                            {BODY_PART_LABELS[item.bodyPartSnapshot]}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleChangeSetCount(item.id, -1)}
                            className="rounded-lg bg-slate-200 px-2 py-1 text-xs font-bold dark:bg-slate-700"
                          >
                            -
                          </button>
                          <span className="w-11 text-center text-xs font-bold">
                            {item.sets.length}set
                          </span>
                          <button
                            type="button"
                            onClick={() => handleChangeSetCount(item.id, 1)}
                            className="rounded-lg bg-slate-200 px-2 py-1 text-xs font-bold dark:bg-slate-700"
                          >
                            +
                          </button>
                          <button
                            type="button"
                            onClick={() => setItems((prev) => prev.filter((i) => i.id !== item.id))}
                            className="p-1 text-slate-400 hover:text-rose-500"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <label className="text-xs font-bold text-slate-500">メモ（任意）</label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="例: 週2回実施"
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setMode('list')}
                  className="rounded-xl px-4 py-2.5 text-xs font-bold text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  戻る
                </button>
                <button
                  type="submit"
                  disabled={!name.trim() || items.length === 0}
                  className="rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-emerald-500 disabled:opacity-40"
                >
                  テンプレートを保存
                </button>
              </div>
            </form>
          )}
        </div>
      </div>

      <ExercisePickerModal
        open={pickerOpen}
        exercises={exercises}
        onClose={() => setPickerOpen(false)}
        onSelect={handleAddExerciseItem}
        onCreateExercise={onCreateExercise}
        title="テンプレートに追加する種目"
      />
    </div>
  );
};
