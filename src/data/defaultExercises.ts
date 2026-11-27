import type { AppSettings, BodyPart, Equipment, Exercise } from '../types/workout';

export const BODY_PART_LABELS: Record<BodyPart, string> = {
  chest: '胸',
  back: '背中',
  legs: '脚',
  shoulders: '肩',
  arms: '腕',
  core: '体幹・腹筋',
  cardio: '有酸素・全身',
  other: 'その他',
};

export const BODY_PART_ORDER: BodyPart[] = [
  'chest',
  'back',
  'legs',
  'shoulders',
  'arms',
  'core',
  'cardio',
  'other',
];

export const EQUIPMENT_LABELS: Record<Equipment, string> = {
  barbell: 'バーベル',
  dumbbell: 'ダンベル',
  machine: 'マシン',
  cable: 'ケーブル',
  bodyweight: '自重',
  kettlebell: 'ケトルベル',
  band: 'チューブ',
  other: 'その他',
};

export const DEFAULT_SETTINGS: AppSettings = {
  weightUnit: 'kg',
  defaultRestSeconds: 90,
  autoStartRestTimer: true,
  soundEnabled: true,
  vibrationEnabled: true,
  theme: 'dark',
};

interface SeedExercise {
  id: string;
  name: string;
  bodyPart: BodyPart;
  equipment: Equipment;
  isBodyweight: boolean;
}

const SEED_EXERCISES: SeedExercise[] = [
  // 胸
  { id: 'ex_bench_press', name: 'ベンチプレス', bodyPart: 'chest', equipment: 'barbell', isBodyweight: false },
  { id: 'ex_incline_db_press', name: 'インクラインダンベルプレス', bodyPart: 'chest', equipment: 'dumbbell', isBodyweight: false },
  { id: 'ex_push_up', name: '腕立て伏せ（プッシュアップ）', bodyPart: 'chest', equipment: 'bodyweight', isBodyweight: true },
  { id: 'ex_dips', name: 'ディップス', bodyPart: 'chest', equipment: 'bodyweight', isBodyweight: true },
  { id: 'ex_chest_fly', name: 'ペックフライ / ダンベルフライ', bodyPart: 'chest', equipment: 'machine', isBodyweight: false },
  // 背中
  { id: 'ex_deadlift', name: 'デッドリフト', bodyPart: 'back', equipment: 'barbell', isBodyweight: false },
  { id: 'ex_pull_up', name: '懸垂（チンニング）', bodyPart: 'back', equipment: 'bodyweight', isBodyweight: true },
  { id: 'ex_lat_pulldown', name: 'ラットプルダウン', bodyPart: 'back', equipment: 'cable', isBodyweight: false },
  { id: 'ex_bent_over_row', name: 'ベントオーバーロウ', bodyPart: 'back', equipment: 'barbell', isBodyweight: false },
  { id: 'ex_one_arm_db_row', name: 'ワンハンドダンベルロウ', bodyPart: 'back', equipment: 'dumbbell', isBodyweight: false },
  // 脚
  { id: 'ex_squat', name: 'バーベルスクワット', bodyPart: 'legs', equipment: 'barbell', isBodyweight: false },
  { id: 'ex_air_squat', name: '自重スクワット', bodyPart: 'legs', equipment: 'bodyweight', isBodyweight: true },
  { id: 'ex_bulgarian_squat', name: 'ブルガリアンスクワット', bodyPart: 'legs', equipment: 'dumbbell', isBodyweight: false },
  { id: 'ex_leg_press', name: 'レッグプレス', bodyPart: 'legs', equipment: 'machine', isBodyweight: false },
  { id: 'ex_rdl', name: 'ルーマニアンデッドリフト', bodyPart: 'legs', equipment: 'barbell', isBodyweight: false },
  // 肩
  { id: 'ex_ohp', name: 'オーバーヘッドプレス', bodyPart: 'shoulders', equipment: 'barbell', isBodyweight: false },
  { id: 'ex_db_shoulder_press', name: 'ダンベルショルダープレス', bodyPart: 'shoulders', equipment: 'dumbbell', isBodyweight: false },
  { id: 'ex_side_raise', name: 'サイドレイズ', bodyPart: 'shoulders', equipment: 'dumbbell', isBodyweight: false },
  // 腕
  { id: 'ex_db_curl', name: 'ダンベルカール', bodyPart: 'arms', equipment: 'dumbbell', isBodyweight: false },
  { id: 'ex_triceps_pushdown', name: 'トライセプスプレスダウン', bodyPart: 'arms', equipment: 'cable', isBodyweight: false },
  // 体幹
  { id: 'ex_ab_roller', name: 'アブローラー', bodyPart: 'core', equipment: 'other', isBodyweight: true },
  { id: 'ex_leg_raise', name: 'ハンギングレッグレイズ', bodyPart: 'core', equipment: 'bodyweight', isBodyweight: true },
  // 有酸素・全身（EMOM でも人気）
  { id: 'ex_kb_swing', name: 'ケトルベルスイング', bodyPart: 'cardio', equipment: 'kettlebell', isBodyweight: false },
  { id: 'ex_burpee', name: 'バーピー', bodyPart: 'cardio', equipment: 'bodyweight', isBodyweight: true },
];

export function createDefaultExercises(nowIso = new Date().toISOString()): Exercise[] {
  return SEED_EXERCISES.map((item) => ({
    ...item,
    notes: '',
    archived: false,
    createdAt: nowIso,
    updatedAt: nowIso,
  }));
}
