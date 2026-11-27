import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Cloud,
  Download,
  Moon,
  Share2,
  Sun,
  Upload,
} from 'lucide-react';
import { useAppData } from '../context/AppDataContext';
import { defaultBackupProvider } from '../services/backup/backupProvider';
import { applyImportData, parseAndValidateImportJson } from '../services/backup/jsonCodec';
import type { ExportDataV1 } from '../types/workout';
import { formatSeconds } from '../utils/dateUtils';

export const SettingsPage: React.FC = () => {
  const { exercises, workouts, templates, settings, updateSettings, refreshAll } = useAppData();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [pendingImport, setPendingImport] = useState<ExportDataV1 | null>(null);
  const [busy, setBusy] = useState(false);

  const handleExport = async (preferShare: boolean) => {
    setBusy(true);
    setStatusMessage(null);
    try {
      const result = await defaultBackupProvider.exportBackup(preferShare);
      await updateSettings({ lastBackupAt: result.exportedAt });
      setStatusMessage({
        type: 'success',
        text:
          result.method === 'share'
            ? `共有メニューから ${result.filename} をエクスポートしました。`
            : `${result.filename} をダウンロードしました。`,
      });
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        setStatusMessage({ type: 'error', text: '共有がキャンセルされました。' });
      } else {
        setStatusMessage({
          type: 'error',
          text: err instanceof Error ? err.message : 'エクスポートに失敗しました。',
        });
      }
    } finally {
      setBusy(false);
    }
  };

  const handleSelectFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setStatusMessage(null);
    try {
      const text = await file.text();
      const validated = parseAndValidateImportJson(text);
      setPendingImport(validated);
    } catch (err) {
      setPendingImport(null);
      setStatusMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'JSON ファイルの検証に失敗しました。',
      });
    }
  };

  const handleConfirmImport = async (mode: 'merge' | 'replace') => {
    if (!pendingImport) return;
    setBusy(true);
    try {
      const res = await applyImportData(pendingImport, mode);
      await refreshAll();
      setPendingImport(null);
      setStatusMessage({
        type: 'success',
        text:
          mode === 'replace'
            ? `全データを復元しました（種目 ${res.importedExercises}件 / ワークアウト ${res.importedWorkouts}件 / テンプレート ${res.importedTemplates}件）。`
            : `データをマージしました（更新・追加：種目 ${res.importedExercises}件 / ワークアウト ${res.importedWorkouts}件 / テンプレート ${res.importedTemplates}件）。`,
      });
    } catch (err) {
      setStatusMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'インポートの適用に失敗しました。',
      });
    } finally {
      setBusy(false);
    }
  };

  const nonEmptyWorkoutsCount = workouts.filter((w) => w.entries.length > 0).length;

  return (
    <div className="space-y-4">
      <h2 className="text-lg font-bold">設定・データ管理</h2>

      {statusMessage && (
        <div
          className={`flex items-start gap-2 rounded-2xl border p-3.5 text-xs font-medium ${
            statusMessage.type === 'success'
              ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
              : 'border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-300'
          }`}
        >
          {statusMessage.type === 'success' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
          ) : (
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
          )}
          <span>{statusMessage.text}</span>
        </div>
      )}

      {/* JSON バックアップ & 移行セクション */}
      <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div>
          <h3 className="text-sm font-bold">JSON バックアップ / データ移行</h3>
          <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
            すべての記録・テンプレートはバージョン管理された構造化 JSON（<code>schemaVersion: 1</code>）として書き出せます。
            Android の共有機能を使えば、そのまま Google ドライブへバックアップ保存できます。
          </p>
        </div>

        <div className="grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-3 text-xs dark:bg-slate-800/60">
          <div>
            <div className="text-slate-400">登録種目</div>
            <div className="mt-0.5 text-base font-bold">{exercises.length} 件</div>
          </div>
          <div>
            <div className="text-slate-400">記録日数</div>
            <div className="mt-0.5 text-base font-bold">{nonEmptyWorkoutsCount} 日</div>
          </div>
          <div>
            <div className="text-slate-400">テンプレート</div>
            <div className="mt-0.5 text-base font-bold">{templates.length} 件</div>
          </div>
          <div className="col-span-3 border-t border-slate-200 pt-2 text-[11px] text-slate-500 dark:border-slate-700 dark:text-slate-400">
            最終バックアップ：
            {settings.lastBackupAt
              ? new Date(settings.lastBackupAt).toLocaleString('ja-JP')
              : 'まだバックアップされていません'}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => handleExport(true)}
            className="flex items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3 text-xs font-bold text-white shadow hover:bg-emerald-500 disabled:opacity-50"
          >
            <Share2 className="h-4 w-4" />
            JSON を共有 / Googleドライブ保存
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => handleExport(false)}
            className="flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white py-3 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 disabled:opacity-50"
          >
            <Download className="h-4 w-4" />
            JSON ファイルをダウンロード
          </button>
        </div>

        <div className="pt-1">
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleSelectFile}
            className="hidden"
          />
          <button
            type="button"
            disabled={busy}
            onClick={() => fileInputRef.current?.click()}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 py-3 text-xs font-bold text-slate-600 hover:border-emerald-500 hover:text-emerald-600 dark:border-slate-700 dark:text-slate-300"
          >
            <Upload className="h-4 w-4" />
            JSON ファイルからインポート / 復元
          </button>
        </div>

        {/* インポート確認プレビュー */}
        {pendingImport && (
          <div className="space-y-3 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3.5">
            <div className="text-xs font-bold text-amber-700 dark:text-amber-300">
              インポート内容の確認（schemaVersion: {pendingImport.schemaVersion}）
            </div>
            <ul className="space-y-1 text-xs text-slate-700 dark:text-slate-200">
              <li>・書き出し日時: {new Date(pendingImport.exportedAt).toLocaleString('ja-JP')}</li>
              <li>・種目数: {pendingImport.exercises.length} 件</li>
              <li>・ワークアウト数: {pendingImport.workouts.length} 件</li>
              <li>・テンプレート数: {pendingImport.templates?.length ?? 0} 件</li>
            </ul>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => handleConfirmImport('merge')}
                className="rounded-xl bg-emerald-600 py-2.5 text-xs font-bold text-white hover:bg-emerald-500"
              >
                マージ（既存を保持して追加）
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => handleConfirmImport('replace')}
                className="rounded-xl bg-rose-600 py-2.5 text-xs font-bold text-white hover:bg-rose-500"
              >
                全データを置換して復元
              </button>
            </div>
            <button
              type="button"
              onClick={() => setPendingImport(null)}
              className="w-full py-1 text-center text-xs text-slate-500 hover:underline"
            >
              キャンセル
            </button>
          </div>
        )}

        <div className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-400">
          <Cloud className="mt-0.5 h-4 w-4 shrink-0 text-sky-500" />
          <div>
            <span className="font-bold text-slate-700 dark:text-slate-200">
              Google ドライブ API 直接同期（今後の拡張対応）
            </span>
            <p className="mt-0.5 text-[11px]">
              現在は上の「JSON を共有」から Android の共有シート経由で Google ドライブへ直接保存できます。
            </p>
          </div>
        </div>
      </section>

      {/* アプリ基本設定 */}
      <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <h3 className="text-sm font-bold">トレーニング・表示設定</h3>

        {/* テーマ */}
        <div className="flex items-center justify-between">
          <div>
            <div className="text-sm font-semibold">テーマ</div>
            <div className="text-xs text-slate-500">ダークモード / ライトモード</div>
          </div>
          <div className="flex rounded-xl border border-slate-200 p-1 dark:border-slate-700">
            <button
              type="button"
              onClick={() => updateSettings({ theme: 'dark' })}
              className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-bold ${
                settings.theme === 'dark'
                  ? 'bg-emerald-600 text-white'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Moon className="h-3.5 w-3.5" />
              ダーク
            </button>
            <button
              type="button"
              onClick={() => updateSettings({ theme: 'light' })}
              className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-bold ${
                settings.theme === 'light'
                  ? 'bg-emerald-600 text-white'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Sun className="h-3.5 w-3.5" />
              ライト
            </button>
          </div>
        </div>

        {/* 重量単位 */}
        <div className="flex items-center justify-between">
          <div>
            <div className="text-sm font-semibold">重量の単位</div>
            <div className="text-xs text-slate-500">新規セット作成時の既定単位</div>
          </div>
          <div className="flex rounded-xl border border-slate-200 p-1 dark:border-slate-700">
            {(['kg', 'lb'] as const).map((unit) => (
              <button
                key={unit}
                type="button"
                onClick={() => updateSettings({ weightUnit: unit })}
                className={`rounded-lg px-3.5 py-1.5 text-xs font-bold ${
                  settings.weightUnit === unit
                    ? 'bg-emerald-600 text-white'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {unit}
              </button>
            ))}
          </div>
        </div>

        {/* デフォルト休憩秒数（-10s / +10s 調整） */}
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="text-sm font-semibold">デフォルト休憩時間</div>
            <div className="text-xs text-slate-500">インターバルタイマーの既定秒数</div>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              aria-label="デフォルト休憩時間を10秒減らす"
              onClick={() =>
                updateSettings({
                  defaultRestSeconds: Math.max(10, settings.defaultRestSeconds - 10),
                })
              }
              className="rounded-lg bg-slate-100 px-2.5 py-1.5 text-xs font-bold hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700"
            >
              -10s
            </button>
            <span className="w-14 text-center font-mono text-sm font-bold tabular-nums">
              {formatSeconds(settings.defaultRestSeconds)}
            </span>
            <button
              type="button"
              aria-label="デフォルト休憩時間を10秒増やす"
              onClick={() =>
                updateSettings({
                  defaultRestSeconds: Math.min(600, settings.defaultRestSeconds + 10),
                })
              }
              className="rounded-lg bg-slate-100 px-2.5 py-1.5 text-xs font-bold hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700"
            >
              +10s
            </button>
          </div>
        </div>

        {/* トグル群 */}
        <label className="flex items-center justify-between">
          <div>
            <div className="text-sm font-semibold">セット完了時にタイマー自動開始</div>
            <div className="text-xs text-slate-500">完了チェックを押すと休憩カウント開始</div>
          </div>
          <input
            type="checkbox"
            checked={settings.autoStartRestTimer}
            onChange={(e) => updateSettings({ autoStartRestTimer: e.target.checked })}
            className="h-5 w-5 accent-emerald-600"
          />
        </label>

        <label className="flex items-center justify-between">
          <div>
            <div className="text-sm font-semibold">タイマー効果音・PRお祝い音</div>
            <div className="text-xs text-slate-500">カウントダウン・終了音・自己ベスト更新音</div>
          </div>
          <input
            type="checkbox"
            checked={settings.soundEnabled}
            onChange={(e) => updateSettings({ soundEnabled: e.target.checked })}
            className="h-5 w-5 accent-emerald-600"
          />
        </label>

        <label className="flex items-center justify-between">
          <div>
            <div className="text-sm font-semibold">バイブレーション通知</div>
            <div className="text-xs text-slate-500">対応 Android 端末での振動通知</div>
          </div>
          <input
            type="checkbox"
            checked={settings.vibrationEnabled}
            onChange={(e) => updateSettings({ vibrationEnabled: e.target.checked })}
            className="h-5 w-5 accent-emerald-600"
          />
        </label>
      </section>
    </div>
  );
};
