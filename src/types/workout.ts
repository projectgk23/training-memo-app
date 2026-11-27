export const CURRENT_SCHEMA_VERSION = 1 as const;
export const APP_NAME = 'TrainingMemoApp';
export const APP_VERSION = '1.1.0';

export type WeightUnit = 'kg' | 'lb';
export type ThemeMode = 'dark' | 'light';
export type SetType = 'warmup' | 'working';
export type EntryMode = 'normal' | 'emom';

export type BodyPart =
  | 'chest'
  | 'back'
  | 'legs'
  | 'shoulders'
  | 'arms'
  | 'core'
  | 'cardio'
  | 'other';

export type Equipment =
  | 'barbell'
  | 'dumbbell'
  | 'machine'
  | 'cable'
  | 'bodyweight'
  | 'kettlebell'
  | 'band'
  | 'other';

export interface AppSettings {
  weightUnit: WeightUnit;
  defaultRestSeconds: number;
  autoStartRestTimer: boolean;
  soundEnabled: boolean;
  vibrationEnabled: boolean;
  theme: ThemeMode;
  lastBackupAt?: string;
}

export interface Exercise {
  id: string;
  name: string;
  bodyPart: BodyPart;
  equipment: Equipment;
  isBodyweight: boolean;
  notes: string;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface WorkoutSet {
  id: string;
  order: number;
  weight: number;
  weightUnit: WeightUnit;
  reps: number;
  setType: SetType;
  completed: boolean;
  /** セットごとの任意メモ */
  notes?: string;
  /** EMOM の場合のラウンド番号 (1始まり) */
  roundNumber?: number;
  /** EMOM でそのラウンドにかかった作業時間（秒） */
  workDurationSeconds?: number;
  completedAt?: string;
}

export interface EmomMetadata {
  sessionId: string;
  intervalSeconds: number;
  totalRounds: number;
  slotIndex: number;
  totalSlots: number;
}

export interface WorkoutEntry {
  id: string;
  exerciseId: string;
  exerciseNameSnapshot: string;
  bodyPartSnapshot: BodyPart;
  order: number;
  mode: EntryMode;
  emom?: EmomMetadata;
  notes: string;
  sets: WorkoutSet[];
}

export interface Workout {
  id: string;
  /** YYYY-MM-DD (ローカル日付) */
  date: string;
  startedAt: string;
  finishedAt?: string;
  notes: string;
  entries: WorkoutEntry[];
  createdAt: string;
  updatedAt: string;
}

export interface TemplateSetPreset {
  weight: number;
  weightUnit: WeightUnit;
  reps: number;
  setType: SetType;
}

export interface TemplateExerciseItem {
  id: string;
  exerciseId: string;
  exerciseNameSnapshot: string;
  bodyPartSnapshot: BodyPart;
  sets: TemplateSetPreset[];
}

export interface WorkoutTemplate {
  id: string;
  name: string;
  notes: string;
  items: TemplateExerciseItem[];
  createdAt: string;
  updatedAt: string;
}

export interface ExportDataV1 {
  schemaVersion: typeof CURRENT_SCHEMA_VERSION;
  app: {
    name: string;
    version: string;
  };
  exportedAt: string;
  settings: AppSettings;
  exercises: Exercise[];
  workouts: Workout[];
  /** トレーニングテンプレート（後方互換のため任意） */
  templates?: WorkoutTemplate[];
}

export interface PreviousExerciseRecord {
  workoutId: string;
  date: string;
  entry: WorkoutEntry;
  totalVolume: number;
  maxWeight: number;
}

export interface ExercisePersonalRecords {
  hasHistory: boolean;
  bestEstimated1RM: number;
  bestWeight: number;
  bestReps: number;
}

export interface PrHitResult {
  isPr: boolean;
  new1RM: boolean;
  newMaxWeight: boolean;
  newMaxReps: boolean;
  estimated1RM: number;
  weight: number;
  reps: number;
}

export interface ExerciseProgressPoint {
  date: string;
  estimated1RM: number;
  maxWeight: number;
  maxReps: number;
  totalVolume: number;
}

export interface EmomSlotConfig {
  id: string;
  exerciseId: string;
  exerciseName: string;
  bodyPart: BodyPart;
  isBodyweight: boolean;
  targetWeight: number;
  targetReps: number;
}

export interface EmomPlan {
  intervalSeconds: number;
  totalRounds: number;
  slots: EmomSlotConfig[];
}

export interface EmomRoundRecord {
  roundNumber: number;
  slotIndex: number;
  exerciseId: string;
  exerciseName: string;
  bodyPart: BodyPart;
  weight: number;
  reps: number;
  completed: boolean;
  workDurationSeconds?: number;
  completedAt?: string;
}
