import { formatBackupTimestamp } from '../../utils/dateUtils';
import { buildExportData, serializeExportData } from './jsonCodec';

export interface BackupExportResult {
  method: 'share' | 'download';
  filename: string;
  exportedAt: string;
}

/**
 * 将来の Google Drive API 直接連携（Phase 2）を差し込めるよう抽象化したインターフェース。
 */
export interface BackupProvider {
  readonly id: string;
  readonly label: string;
  exportBackup(): Promise<BackupExportResult>;
}

/**
 * Phase 1 実装：
 * Android Chrome 等では Web Share API で JSON ファイルを共有シートへ渡す（そのまま Google ドライブ等へ保存可）。
 * 非対応環境（PCブラウザ等）では通常のファイルダウンロードにフォールバックする。
 */
export class LocalFileBackupProvider implements BackupProvider {
  readonly id = 'local-file';
  readonly label = 'JSONファイル書き出し / 共有';

  async exportBackup(preferShare = true): Promise<BackupExportResult> {
    const data = await buildExportData();
    const jsonText = serializeExportData(data);
    const filename = `training-memo-${formatBackupTimestamp(new Date(data.exportedAt))}.json`;
    const blob = new Blob([jsonText], { type: 'application/json;charset=utf-8' });

    if (preferShare && typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      const file = new File([blob], filename, { type: 'application/json' });
      const canShareFiles =
        typeof navigator.canShare === 'function' ? navigator.canShare({ files: [file] }) : false;

      if (canShareFiles) {
        try {
          await navigator.share({
            title: '筋トレメモ バックアップ',
            text: `筋トレメモのバックアップデータ (${filename})`,
            files: [file],
          });
          return { method: 'share', filename, exportedAt: data.exportedAt };
        } catch (err) {
          // ユーザーが共有シートをキャンセルした場合はエラーとして上位に伝える
          if (err instanceof DOMException && err.name === 'AbortError') {
            throw err;
          }
          // その他の共有失敗はダウンロードへフォールバック
        }
      }
    }

    const url = URL.createObjectURL(blob);
    try {
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } finally {
      URL.revokeObjectURL(url);
    }

    return { method: 'download', filename, exportedAt: data.exportedAt };
  }
}

export const defaultBackupProvider = new LocalFileBackupProvider();
