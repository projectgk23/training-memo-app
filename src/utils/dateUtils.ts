/** ローカルタイムゾーンで YYYY-MM-DD を返す */
export function toLocalDateString(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** YYYY-MM-DD を日本語の短縮表示（例: 11/28 (土)）にする */
export function formatDateJapanese(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return dateStr;
  const dt = new Date(y, m - 1, d);
  const weekdays = ['日', '月', '火', '水', '木', '金', '土'];
  return `${y}/${m}/${d} (${weekdays[dt.getDay()]})`;
}

export function formatShortDate(dateStr: string): string {
  const parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;
  return `${Number(parts[1])}/${Number(parts[2])}`;
}

/** 秒数を mm:ss 形式にフォーマット */
export function formatSeconds(totalSeconds: number): string {
  const clamped = Math.max(0, Math.ceil(totalSeconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

/** 指定年月のカレンダーグリッド（日曜始まり、42マスまたは35マス）を返す */
export function getCalendarDays(year: number, monthIndex: number): Array<{ dateStr: string; day: number; isCurrentMonth: boolean }> {
  const firstDay = new Date(year, monthIndex, 1);
  const startWeekday = firstDay.getDay();
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const totalCells = startWeekday + daysInMonth > 35 ? 42 : 35;

  const cells: Array<{ dateStr: string; day: number; isCurrentMonth: boolean }> = [];
  for (let i = 0; i < totalCells; i++) {
    const dt = new Date(year, monthIndex, i - startWeekday + 1);
    cells.push({
      dateStr: toLocalDateString(dt),
      day: dt.getDate(),
      isCurrentMonth: dt.getMonth() === monthIndex,
    });
  }
  return cells;
}

/** バックアップ用ファイル名の日時スタンプ (YYYYMMDD-HHmm) */
export function formatBackupTimestamp(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${y}${m}${d}-${hh}${mm}`;
}
