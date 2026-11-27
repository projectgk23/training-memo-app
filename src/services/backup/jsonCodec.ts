import { DEFAULT_SETTINGS } from '../../data/defaultExercises';
import {
  APP_NAME,
  APP_VERSION,
  CURRENT_SCHEMA_VERSION,
  type AppSettings,
  type BodyPart,
  type Equipment,
  type Exercise,
  type ExportDataV1,
  type TemplateExerciseItem,
  type TemplateSetPreset,
  type Workout,
  type WorkoutEntry,
  type WorkoutSet,
  type WorkoutTemplate,
} from '../../types/workout';
import {
  bulkImportToDb,
  loadAllExercises,
  loadAllTemplates,
  loadAllWorkouts,
  loadSettings,
} from '../storage/db';

const VALID_BODY_PARTS: ReadonlySet<string> = new Set<BodyPart>([
  'chest',
  'back',
  'legs',
  'shoulders',
  'arms',
  'core',
  'cardio',
  'other',
]);

const VALID_EQUIPMENTS: ReadonlySet<string> = new Set<Equipment>([
  'barbell',
  'dumbbell',
  'machine',
  'cable',
  'bodyweight',
  'kettlebell',
  'band',
  'other',
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function assertString(value: unknown, fieldPath: string): string {
  if (typeof value !== 'string') {
    throw new Error(`${fieldPath} は文字列である必要があります`);
  }
  return value;
}

function assertNumber(value: unknown, fieldPath: string): number {
  if (typeof value !== 'number' || Number.isNaN(value) || !Number.isFinite(value)) {
    throw new Error(`${fieldPath} は有効な数値である必要があります`);
  }
  return value;
}

function validateExercise(raw: unknown, index: number): Exercise {
  const path = `exercises[${index}]`;
  if (!isRecord(raw)) throw new Error(`${path} がオブジェクトではありません`);

  const id = assertString(raw.id, `${path}.id`);
  const name = assertString(raw.name, `${path}.name`);
  if (!id.trim() || !name.trim()) {
    throw new Error(`${path} の id または name が空です`);
  }

  const bodyPart =
    typeof raw.bodyPart === 'string' && VALID_BODY_PARTS.has(raw.bodyPart)
      ? (raw.bodyPart as BodyPart)
      : 'other';
  const equipment =
    typeof raw.equipment === 'string' && VALID_EQUIPMENTS.has(raw.equipment)
      ? (raw.equipment as Equipment)
      : 'other';

  const now = new Date().toISOString();
  return {
    id,
    name,
    bodyPart,
    equipment,
    isBodyweight: Boolean(raw.isBodyweight),
    notes: typeof raw.notes === 'string' ? raw.notes : '',
    archived: Boolean(raw.archived),
    createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : now,
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : now,
  };
}

function validateSet(raw: unknown, path: string, index: number): WorkoutSet {
  if (!isRecord(raw)) throw new Error(`${path} がオブジェクトではありません`);
  const id = assertString(raw.id, `${path}.id`);
  const weight = assertNumber(raw.weight, `${path}.weight`);
  const reps = assertNumber(raw.reps, `${path}.reps`);
  if (weight < 0 || reps < 0) {
    throw new Error(`${path} の重量または回数が負の値です`);
  }
  const weightUnit = raw.weightUnit === 'lb' ? 'lb' : 'kg';
  const setType = raw.setType === 'warmup' ? 'warmup' : 'working';

  const validated: WorkoutSet = {
    id,
    order: typeof raw.order === 'number' ? raw.order : index,
    weight,
    weightUnit,
    reps,
    setType,
    completed: Boolean(raw.completed),
  };

  if (typeof raw.notes === 'string' && raw.notes.length > 0) {
    validated.notes = raw.notes;
  }
  if (typeof raw.roundNumber === 'number' && raw.roundNumber >= 1) {
    validated.roundNumber = raw.roundNumber;
  }
  if (typeof raw.workDurationSeconds === 'number' && raw.workDurationSeconds >= 0) {
    validated.workDurationSeconds = raw.workDurationSeconds;
  }
  if (typeof raw.completedAt === 'string') {
    validated.completedAt = raw.completedAt;
  }
  return validated;
}

function validateEntry(raw: unknown, path: string, index: number): WorkoutEntry {
  if (!isRecord(raw)) throw new Error(`${path} がオブジェクトではありません`);
  const id = assertString(raw.id, `${path}.id`);
  const exerciseId = assertString(raw.exerciseId, `${path}.exerciseId`);
  const exerciseNameSnapshot =
    typeof raw.exerciseNameSnapshot === 'string' && raw.exerciseNameSnapshot.trim()
      ? raw.exerciseNameSnapshot
      : exerciseId;
  const bodyPartSnapshot =
    typeof raw.bodyPartSnapshot === 'string' && VALID_BODY_PARTS.has(raw.bodyPartSnapshot)
      ? (raw.bodyPartSnapshot as BodyPart)
      : 'other';

  if (!Array.isArray(raw.sets)) {
    throw new Error(`${path}.sets は配列である必要があります`);
  }

  const sets = raw.sets.map((s, si) => validateSet(s, `${path}.sets[${si}]`, si));
  const mode = raw.mode === 'emom' ? 'emom' : 'normal';

  const entry: WorkoutEntry = {
    id,
    exerciseId,
    exerciseNameSnapshot,
    bodyPartSnapshot,
    order: typeof raw.order === 'number' ? raw.order : index,
    mode,
    notes: typeof raw.notes === 'string' ? raw.notes : '',
    sets,
  };

  if (mode === 'emom' && isRecord(raw.emom)) {
    entry.emom = {
      sessionId: typeof raw.emom.sessionId === 'string' ? raw.emom.sessionId : id,
      intervalSeconds:
        typeof raw.emom.intervalSeconds === 'number' && raw.emom.intervalSeconds > 0
          ? raw.emom.intervalSeconds
          : 60,
      totalRounds:
        typeof raw.emom.totalRounds === 'number' && raw.emom.totalRounds > 0
          ? raw.emom.totalRounds
          : sets.length || 1,
      slotIndex: typeof raw.emom.slotIndex === 'number' ? raw.emom.slotIndex : 0,
      totalSlots:
        typeof raw.emom.totalSlots === 'number' && raw.emom.totalSlots > 0 ? raw.emom.totalSlots : 1,
    };
  }

  return entry;
}

function validateWorkout(raw: unknown, index: number): Workout {
  const path = `workouts[${index}]`;
  if (!isRecord(raw)) throw new Error(`${path} がオブジェクトではありません`);

  const id = assertString(raw.id, `${path}.id`);
  const date = assertString(raw.date, `${path}.date`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    throw new Error(`${path}.date は YYYY-MM-DD 形式である必要があります`);
  }
  if (!Array.isArray(raw.entries)) {
    throw new Error(`${path}.entries は配列である必要があります`);
  }

  const now = new Date().toISOString();
  const workout: Workout = {
    id,
    date,
    startedAt: typeof raw.startedAt === 'string' ? raw.startedAt : now,
    notes: typeof raw.notes === 'string' ? raw.notes : '',
    entries: raw.entries.map((e, ei) => validateEntry(e, `${path}.entries[${ei}]`, ei)),
    createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : now,
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : now,
  };

  if (typeof raw.finishedAt === 'string') {
    workout.finishedAt = raw.finishedAt;
  }

  return workout;
}

function validateTemplate(raw: unknown, index: number): WorkoutTemplate {
  const path = `templates[${index}]`;
  if (!isRecord(raw)) throw new Error(`${path} がオブジェクトではありません`);
  const id = assertString(raw.id, `${path}.id`);
  const name = assertString(raw.name, `${path}.name`);
  if (!Array.isArray(raw.items)) {
    throw new Error(`${path}.items は配列である必要があります`);
  }

  const items: TemplateExerciseItem[] = raw.items.map((item, ii) => {
    const ipath = `${path}.items[${ii}]`;
    if (!isRecord(item)) throw new Error(`${ipath} がオブジェクトではありません`);
    const itemId = assertString(item.id, `${ipath}.id`);
    const exerciseId = assertString(item.exerciseId, `${ipath}.exerciseId`);
    const exerciseNameSnapshot =
      typeof item.exerciseNameSnapshot === 'string' && item.exerciseNameSnapshot.trim()
        ? item.exerciseNameSnapshot
        : exerciseId;
    const bodyPartSnapshot =
      typeof item.bodyPartSnapshot === 'string' && VALID_BODY_PARTS.has(item.bodyPartSnapshot)
        ? (item.bodyPartSnapshot as BodyPart)
        : 'other';

    const sets: TemplateSetPreset[] = Array.isArray(item.sets)
      ? item.sets.map((s, si) => {
          const spath = `${ipath}.sets[${si}]`;
          if (!isRecord(s)) throw new Error(`${spath} がオブジェクトではありません`);
          const weight = assertNumber(s.weight, `${spath}.weight`);
          const reps = assertNumber(s.reps, `${spath}.reps`);
          if (weight < 0 || reps < 0) {
            throw new Error(`${spath} の重量または回数が負の値です`);
          }
          return {
            weight,
            weightUnit: s.weightUnit === 'lb' ? 'lb' : 'kg',
            reps,
            setType: s.setType === 'warmup' ? 'warmup' : 'working',
          };
        })
      : [];

    return {
      id: itemId,
      exerciseId,
      exerciseNameSnapshot,
      bodyPartSnapshot,
      sets,
    };
  });

  const now = new Date().toISOString();
  return {
    id,
    name,
    notes: typeof raw.notes === 'string' ? raw.notes : '',
    items,
    createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : now,
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : now,
  };
}

function validateSettings(raw: unknown): AppSettings {
  if (!isRecord(raw)) return { ...DEFAULT_SETTINGS };
  return {
    weightUnit: raw.weightUnit === 'lb' ? 'lb' : 'kg',
    defaultRestSeconds:
      typeof raw.defaultRestSeconds === 'number' &&
      raw.defaultRestSeconds >= 10 &&
      raw.defaultRestSeconds <= 600
        ? raw.defaultRestSeconds
        : DEFAULT_SETTINGS.defaultRestSeconds,
    autoStartRestTimer:
      typeof raw.autoStartRestTimer === 'boolean'
        ? raw.autoStartRestTimer
        : DEFAULT_SETTINGS.autoStartRestTimer,
    soundEnabled:
      typeof raw.soundEnabled === 'boolean' ? raw.soundEnabled : DEFAULT_SETTINGS.soundEnabled,
    vibrationEnabled:
      typeof raw.vibrationEnabled === 'boolean'
        ? raw.vibrationEnabled
        : DEFAULT_SETTINGS.vibrationEnabled,
    theme: raw.theme === 'light' ? 'light' : 'dark',
    lastBackupAt: typeof raw.lastBackupAt === 'string' ? raw.lastBackupAt : undefined,
  };
}

/** DB 全データから ExportDataV1 オブジェクトを構築 */
export async function buildExportData(): Promise<ExportDataV1> {
  const [settings, exercises, workouts, templates] = await Promise.all([
    loadSettings(),
    loadAllExercises(),
    loadAllWorkouts(),
    loadAllTemplates(),
  ]);

  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    app: {
      name: APP_NAME,
      version: APP_VERSION,
    },
    exportedAt: new Date().toISOString(),
    settings,
    exercises,
    workouts,
    templates,
  };
}

/** 整形済み JSON 文字列を生成 */
export function serializeExportData(data: ExportDataV1): string {
  return JSON.stringify(data, null, 2);
}

/** 外部 JSON 文字列を厳密にパース・検証する */
export function parseAndValidateImportJson(rawText: string): ExportDataV1 {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error('JSON の構文が正しくありません。ファイルが破損していないか確認してください。');
  }

  if (!isRecord(parsed)) {
    throw new Error('JSON のルートはオブジェクトである必要があります。');
  }

  if (parsed.schemaVersion !== CURRENT_SCHEMA_VERSION) {
    throw new Error(
      `未対応の schemaVersion (${String(parsed.schemaVersion)}) です。対応バージョン: ${CURRENT_SCHEMA_VERSION}`,
    );
  }

  if (!Array.isArray(parsed.exercises)) {
    throw new Error('exercises 配列が見つかりません。');
  }
  if (!Array.isArray(parsed.workouts)) {
    throw new Error('workouts 配列が見つかりません。');
  }

  const exercises = parsed.exercises.map((ex, i) => validateExercise(ex, i));
  const workouts = parsed.workouts.map((w, i) => validateWorkout(w, i));
  const templates = Array.isArray(parsed.templates)
    ? parsed.templates.map((t, i) => validateTemplate(t, i))
    : [];
  const settings = validateSettings(parsed.settings);

  const appInfo = isRecord(parsed.app)
    ? {
        name: typeof parsed.app.name === 'string' ? parsed.app.name : APP_NAME,
        version: typeof parsed.app.version === 'string' ? parsed.app.version : APP_VERSION,
      }
    : { name: APP_NAME, version: APP_VERSION };

  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    app: appInfo,
    exportedAt: typeof parsed.exportedAt === 'string' ? parsed.exportedAt : new Date().toISOString(),
    settings,
    exercises,
    workouts,
    templates,
  };
}

/** 検証済みデータを IndexedDB に適用する */
export async function applyImportData(
  data: ExportDataV1,
  mode: 'merge' | 'replace',
): Promise<{ importedExercises: number; importedWorkouts: number; importedTemplates: number }> {
  return bulkImportToDb(
    {
      settings: data.settings,
      exercises: data.exercises,
      workouts: data.workouts,
      templates: data.templates ?? [],
    },
    mode,
  );
}
