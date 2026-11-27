import React, { useMemo, useState } from 'react';
import {
  Archive,
  ArchiveRestore,
  Edit3,
  History,
  Plus,
  Search,
  Timer,
  Trophy,
  X,
} from 'lucide-react';
import { ExerciseProgressChart } from '../components/ExerciseProgressChart';
import { useAppData } from '../context/AppDataContext';
import { BODY_PART_LABELS, BODY_PART_ORDER, EQUIPMENT_LABELS } from '../data/defaultExercises';
import type { BodyPart, Equipment, Exercise } from '../types/workout';
import { formatDateJapanese } from '../utils/dateUtils';
import {
  calculateExercisePersonalRecords,
  formatSetsCompact,
  generateId,
  getExerciseHistory,
  getExerciseProgressPoints,
} from '../utils/workoutUtils';

export const ExercisesPage: React.FC = () => {
  const { exercises, workouts, settings, upsertExercise } = useAppData();
  const [query, setQuery] = useState('');
  const [selectedPart, setSelectedPart] = useState<BodyPart | 'all'>('all');
  const [showArchived, setShowArchived] = useState(false);

  const [editing, setEditing] = useState<Exercise | null>(null);
  const [isNewModal, setIsNewModal] = useState(false);
  const [historyTarget, setHistoryTarget] = useState<Exercise | null>(null);

  const [formName, setFormName] = useState('');
  const [formPart, setFormPart] = useState<BodyPart>('chest');
  const [formEquipment, setFormEquipment] = useState<Equipment>('barbell');
  const [formBodyweight, setFormBodyweight] = useState(false);
  const [formNotes, setFormNotes] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return exercises
      .filter((e) => (showArchived ? true : !e.archived))
      .filter((e) => (selectedPart === 'all' ? true : e.bodyPart === selectedPart))
      .filter((e) => (q ? e.name.toLowerCase().includes(q) : true))
      .sort((a, b) => {
        if (a.archived !== b.archived) return a.archived ? 1 : -1;
        const diff = BODY_PART_ORDER.indexOf(a.bodyPart) - BODY_PART_ORDER.indexOf(b.bodyPart);
        if (diff !== 0) return diff;
        return a.name.localeCompare(b.name, 'ja');
      });
  }, [exercises, query, selectedPart, showArchived]);

  const openNew = () => {
    setEditing(null);
    setIsNewModal(true);
    setFormName('');
    setFormPart(selectedPart === 'all' ? 'chest' : selectedPart);
    setFormEquipment('barbell');
    setFormBodyweight(false);
    setFormNotes('');
  };

  const openEdit = (ex: Exercise) => {
    setEditing(ex);
    setIsNewModal(true);
    setFormName(ex.name);
    setFormPart(ex.bodyPart);
    setFormEquipment(ex.equipment);
    setFormBodyweight(ex.isBodyweight);
    setFormNotes(ex.notes);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = formName.trim();
    if (!trimmed) return;
    const now = new Date().toISOString();
    const next: Exercise = editing
      ? {
          ...editing,
          name: trimmed,
          bodyPart: formPart,
          equipment: formEquipment,
          isBodyweight: formBodyweight,
          notes: formNotes.trim(),
          updatedAt: now,
        }
      : {
          id: `ex_${generateId()}`,
          name: trimmed,
          bodyPart: formPart,
          equipment: formEquipment,
          isBodyweight: formBodyweight,
          notes: formNotes.trim(),
          archived: false,
          createdAt: now,
          updatedAt: now,
        };
    await upsertExercise(next);
    setIsNewModal(false);
  };

  const toggleArchive = async (ex: Exercise) => {
    await upsertExercise({
      ...ex,
      archived: !ex.archived,
      updatedAt: new Date().toISOString(),
    });
  };

  const targetHistory = useMemo(
    () => (historyTarget ? getExerciseHistory(workouts, historyTarget.id) : []),
    [historyTarget, workouts],
  );

  const targetPr = useMemo(
    () => (historyTarget ? calculateExercisePersonalRecords(workouts, historyTarget.id) : null),
    [historyTarget, workouts],
  );

  const targetProgressPoints = useMemo(
    () => (historyTarget ? getExerciseProgressPoints(workouts, historyTarget.id) : []),
    [historyTarget, workouts],
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold">種目リスト</h2>
        <button
          type="button"
          onClick={openNew}
          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white shadow hover:bg-emerald-500"
        >
          <Plus className="h-4 w-4" />
          種目を追加
        </button>
      </div>

      {/* 検索 & フィルタ */}
      <div className="space-y-2.5 rounded-2xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="種目名で検索..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-800"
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

        <label className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
          <input
            type="checkbox"
            checked={showArchived}
            onChange={(e) => setShowArchived(e.target.checked)}
            className="h-3.5 w-3.5 accent-emerald-600"
          />
          アーカイブ済み種目も表示
        </label>
      </div>

      {/* 種目一覧 */}
      <div className="space-y-2">
        {filtered.map((ex) => {
          const hist = getExerciseHistory(workouts, ex.id);
          const pr = calculateExercisePersonalRecords(workouts, ex.id);
          return (
            <div
              key={ex.id}
              className={`flex items-center justify-between gap-2 rounded-2xl border p-3.5 ${
                ex.archived
                  ? 'border-slate-200/60 bg-slate-100/60 opacity-60 dark:border-slate-800/60 dark:bg-slate-900/40'
                  : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'
              }`}
            >
              <button
                type="button"
                onClick={() => setHistoryTarget(ex)}
                className="min-w-0 flex-1 text-left"
              >
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-sm font-bold">{ex.name}</span>
                  <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                    {BODY_PART_LABELS[ex.bodyPart]}
                  </span>
                  <span className="text-[10px] text-slate-400">
                    {EQUIPMENT_LABELS[ex.equipment]}
                  </span>
                  {ex.archived && (
                    <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] text-amber-600 dark:text-amber-300">
                      アーカイブ
                    </span>
                  )}
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span>記録 {hist.length}回</span>
                  {pr.bestEstimated1RM > 0 && (
                    <span className="font-semibold text-amber-600 dark:text-amber-400">
                      推定1RM {pr.bestEstimated1RM}
                      {settings.weightUnit}
                    </span>
                  )}
                  {pr.bestReps > 0 && (
                    <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                      最高 {pr.bestReps}回
                    </span>
                  )}
                </div>
              </button>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  aria-label="履歴を表示"
                  onClick={() => setHistoryTarget(ex)}
                  className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-emerald-600 dark:hover:bg-slate-800"
                >
                  <History className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  aria-label="編集"
                  onClick={() => openEdit(ex)}
                  className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                >
                  <Edit3 className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  aria-label={ex.archived ? 'アーカイブ解除' : 'アーカイブ'}
                  onClick={() => toggleArchive(ex)}
                  className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-amber-500 dark:hover:bg-slate-800"
                >
                  {ex.archived ? (
                    <ArchiveRestore className="h-4 w-4" />
                  ) : (
                    <Archive className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* 追加・編集モーダル */}
      {isNewModal && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-xs sm:items-center">
          <form
            onSubmit={handleSave}
            className="w-full max-w-lg space-y-4 rounded-t-3xl bg-white p-5 dark:bg-slate-900 sm:rounded-3xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold">{editing ? '種目を編集' : '新しい種目を追加'}</h3>
              <button
                type="button"
                onClick={() => setIsNewModal(false)}
                className="rounded-full p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div>
              <label className="text-xs font-bold text-slate-500">種目名</label>
              <input
                type="text"
                required
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
                placeholder="例: ダンベルフライ"
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold text-slate-500">部位</label>
                <select
                  value={formPart}
                  onChange={(e) => setFormPart(e.target.value as BodyPart)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-800"
                >
                  {BODY_PART_ORDER.map((p) => (
                    <option key={p} value={p}>
                      {BODY_PART_LABELS[p]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs font-bold text-slate-500">器具</label>
                <select
                  value={formEquipment}
                  onChange={(e) => {
                    const eq = e.target.value as Equipment;
                    setFormEquipment(eq);
                    if (eq === 'bodyweight') setFormBodyweight(true);
                  }}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-800"
                >
                  {Object.entries(EQUIPMENT_LABELS).map(([k, label]) => (
                    <option key={k} value={k}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={formBodyweight}
                onChange={(e) => setFormBodyweight(e.target.checked)}
                className="h-4 w-4 accent-emerald-600"
              />
              自重種目として扱う（重量0でも「自重」表示）
            </label>

            <div>
              <label className="text-xs font-bold text-slate-500">メモ（フォームのポイント等）</label>
              <textarea
                rows={2}
                value={formNotes}
                onChange={(e) => setFormNotes(e.target.value)}
                className="mt-1 w-full resize-none rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsNewModal(false)}
                className="rounded-xl px-4 py-2.5 text-sm font-semibold text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                キャンセル
              </button>
              <button
                type="submit"
                className="rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-emerald-500"
              >
                保存
              </button>
            </div>
          </form>
        </div>
      )}

      {/* 種目別履歴・推移グラフモーダル */}
      {historyTarget && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-xs sm:items-center">
          <div className="flex max-h-[88vh] w-full max-w-lg flex-col rounded-t-3xl bg-white dark:bg-slate-900 sm:rounded-3xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
              <div>
                <h3 className="text-base font-bold">{historyTarget.name} の履歴</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {BODY_PART_LABELS[historyTarget.bodyPart]} ・ 全 {targetHistory.length} セッション
                </p>
              </div>
              <button
                type="button"
                onClick={() => setHistoryTarget(null)}
                className="rounded-full p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto p-4">
              {/* 自己ベストサマリーカード */}
              {targetPr?.hasHistory && (
                <div className="grid grid-cols-3 gap-2">
                  <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-2.5 text-center">
                    <div className="flex items-center justify-center gap-1 text-[10px] font-bold text-amber-600 dark:text-amber-400">
                      <Trophy className="h-3 w-3" />
                      推定1RM
                    </div>
                    <div className="mt-0.5 text-base font-black tabular-nums">
                      {targetPr.bestEstimated1RM > 0
                        ? `${targetPr.bestEstimated1RM}${settings.weightUnit}`
                        : '-'}
                    </div>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-center dark:border-slate-800 dark:bg-slate-800/60">
                    <div className="text-[10px] font-bold text-slate-500 dark:text-slate-400">
                      実測最大重量
                    </div>
                    <div className="mt-0.5 text-base font-black tabular-nums">
                      {targetPr.bestWeight > 0
                        ? `${targetPr.bestWeight}${settings.weightUnit}`
                        : '自重'}
                    </div>
                  </div>
                  <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-2.5 text-center">
                    <div className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                      最高回数
                    </div>
                    <div className="mt-0.5 text-base font-black tabular-nums">
                      {targetPr.bestReps}回
                    </div>
                  </div>
                </div>
              )}

              {/* 推移ミニグラフ */}
              {targetProgressPoints.length > 0 && (
                <ExerciseProgressChart
                  points={targetProgressPoints}
                  weightUnit={settings.weightUnit}
                  isBodyweight={historyTarget.isBodyweight}
                />
              )}

              {targetHistory.length === 0 ? (
                <p className="py-8 text-center text-sm text-slate-500">まだこの種目の記録はありません</p>
              ) : (
                targetHistory.map((item) => (
                  <div
                    key={`${item.workoutId}-${item.entry.id}`}
                    className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-800/60"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold">{formatDateJapanese(item.date)}</span>
                      <div className="flex items-center gap-1.5">
                        {item.entry.mode === 'emom' && (
                          <span className="inline-flex items-center gap-0.5 rounded bg-violet-500/20 px-1.5 py-0.5 text-[10px] font-bold text-violet-600 dark:text-violet-300">
                            <Timer className="h-3 w-3" />
                            EMOM
                          </span>
                        )}
                        {item.totalVolume > 0 && (
                          <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                            計 {Math.round(item.totalVolume).toLocaleString()}
                            {settings.weightUnit}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="mt-1.5 text-xs text-slate-700 dark:text-slate-200">
                      {formatSetsCompact(item.entry.sets, historyTarget.isBodyweight)}
                    </div>
                    {item.entry.sets.some((s) => s.notes) && (
                      <div className="mt-1 space-y-0.5 text-[11px] text-sky-600 dark:text-sky-400">
                        {item.entry.sets.map(
                          (s, i) =>
                            s.notes && (
                              <div key={s.id}>
                                #{i + 1} メモ: {s.notes}
                              </div>
                            ),
                        )}
                      </div>
                    )}
                    {item.entry.notes && (
                      <div className="mt-1 text-[11px] text-slate-500">メモ: {item.entry.notes}</div>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
