import React, { useMemo, useState } from 'react';
import { Plus, Search, X } from 'lucide-react';
import { BODY_PART_LABELS, BODY_PART_ORDER } from '../data/defaultExercises';
import type { BodyPart, Exercise } from '../types/workout';
import { generateId } from '../utils/workoutUtils';

interface ExercisePickerModalProps {
  open: boolean;
  exercises: Exercise[];
  onClose: () => void;
  onSelect: (exercise: Exercise) => void;
  onCreateExercise: (exercise: Exercise) => Promise<void>;
  title?: string;
}

export const ExercisePickerModal: React.FC<ExercisePickerModalProps> = ({
  open,
  exercises,
  onClose,
  onSelect,
  onCreateExercise,
  title = '種目を選択',
}) => {
  const [query, setQuery] = useState('');
  const [selectedPart, setSelectedPart] = useState<BodyPart | 'all'>('all');
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState('');
  const [newPart, setNewPart] = useState<BodyPart>('chest');
  const [newBodyweight, setNewBodyweight] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return exercises
      .filter((e) => !e.archived)
      .filter((e) => (selectedPart === 'all' ? true : e.bodyPart === selectedPart))
      .filter((e) => (q ? e.name.toLowerCase().includes(q) : true))
      .sort((a, b) => {
        const partDiff = BODY_PART_ORDER.indexOf(a.bodyPart) - BODY_PART_ORDER.indexOf(b.bodyPart);
        if (partDiff !== 0) return partDiff;
        return a.name.localeCompare(b.name, 'ja');
      });
  }, [exercises, query, selectedPart]);

  if (!open) return null;

  const handleQuickCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) return;
    const now = new Date().toISOString();
    const created: Exercise = {
      id: `ex_${generateId()}`,
      name: trimmed,
      bodyPart: newPart,
      equipment: newBodyweight ? 'bodyweight' : 'other',
      isBodyweight: newBodyweight,
      notes: '',
      archived: false,
      createdAt: now,
      updatedAt: now,
    };
    await onCreateExercise(created);
    setNewName('');
    setCreating(false);
    onSelect(created);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-xs sm:items-center">
      <div className="flex max-h-[88vh] w-full max-w-xl flex-col rounded-t-3xl bg-white dark:bg-slate-900 sm:rounded-3xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3.5 dark:border-slate-800">
          <h2 className="text-base font-bold">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="閉じる"
            className="rounded-full p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-2.5 border-b border-slate-200 p-3 dark:border-slate-800">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="種目名で検索..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-9 pr-3 text-sm outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-800"
            />
          </div>

          <div className="flex gap-1.5 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setSelectedPart('all')}
              className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${
                selectedPart === 'all'
                  ? 'bg-emerald-600 text-white'
                  : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              すべて
            </button>
            {BODY_PART_ORDER.map((part) => (
              <button
                key={part}
                type="button"
                onClick={() => setSelectedPart(part)}
                className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${
                  selectedPart === part
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                {BODY_PART_LABELS[part]}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-3">
          {creating ? (
            <form onSubmit={handleQuickCreate} className="space-y-3 rounded-2xl border border-emerald-500/40 bg-emerald-500/5 p-4">
              <div className="text-sm font-bold text-emerald-600 dark:text-emerald-400">
                新しい種目をクイック登録
              </div>
              <input
                type="text"
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="例: ダンベルベンチプレス"
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
              <div className="flex flex-wrap items-center gap-3">
                <select
                  value={newPart}
                  onChange={(e) => setNewPart(e.target.value as BodyPart)}
                  className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                >
                  {BODY_PART_ORDER.map((p) => (
                    <option key={p} value={p}>
                      {BODY_PART_LABELS[p]}
                    </option>
                  ))}
                </select>
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={newBodyweight}
                    onChange={(e) => setNewBodyweight(e.target.checked)}
                    className="h-4 w-4 accent-emerald-600"
                  />
                  自重種目
                </label>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setCreating(false)}
                  className="rounded-xl px-3 py-2 text-xs font-semibold text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  キャンセル
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
                >
                  登録して選択
                </button>
              </div>
            </form>
          ) : (
            <>
              <button
                type="button"
                onClick={() => {
                  setNewName(query.trim());
                  setNewPart(selectedPart === 'all' ? 'chest' : selectedPart);
                  setCreating(true);
                }}
                className="mb-3 flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-emerald-500/60 py-2.5 text-sm font-semibold text-emerald-600 hover:bg-emerald-500/10 dark:text-emerald-400"
              >
                <Plus className="h-4 w-4" />
                新しい種目を追加
              </button>

              {filtered.length === 0 ? (
                <p className="py-8 text-center text-sm text-slate-500">該当する種目がありません</p>
              ) : (
                <div className="space-y-1.5">
                  {filtered.map((ex) => (
                    <button
                      key={ex.id}
                      type="button"
                      onClick={() => {
                        onSelect(ex);
                        onClose();
                      }}
                      className="flex w-full items-center justify-between rounded-xl border border-slate-200/80 bg-slate-50/70 px-3.5 py-3 text-left transition hover:border-emerald-500/60 hover:bg-emerald-500/5 dark:border-slate-800 dark:bg-slate-800/50"
                    >
                      <div>
                        <div className="text-sm font-semibold">{ex.name}</div>
                        <div className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                          <span>{BODY_PART_LABELS[ex.bodyPart]}</span>
                          {ex.isBodyweight && (
                            <span className="rounded bg-slate-200 px-1.5 py-0.5 text-[10px] dark:bg-slate-700">
                              自重
                            </span>
                          )}
                        </div>
                      </div>
                      <Plus className="h-4 w-4 text-emerald-500" />
                    </button>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
