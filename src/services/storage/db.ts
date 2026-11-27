import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import { createDefaultExercises, DEFAULT_SETTINGS } from '../../data/defaultExercises';
import type {
  AppSettings,
  EmomPlan,
  Exercise,
  Workout,
  WorkoutTemplate,
} from '../../types/workout';

const DB_NAME = 'training-memo-db';
const DB_VERSION = 2;

interface TrainingMemoDBSchema extends DBSchema {
  exercises: {
    key: string;
    value: Exercise;
    indexes: { 'by-bodyPart': string };
  };
  workouts: {
    key: string;
    value: Workout;
    indexes: { 'by-date': string };
  };
  templates: {
    key: string;
    value: WorkoutTemplate;
  };
  meta: {
    key: string;
    value: {
      key: string;
      value: unknown;
    };
  };
}

let dbPromise: Promise<IDBPDatabase<TrainingMemoDBSchema>> | null = null;

export function getDb(): Promise<IDBPDatabase<TrainingMemoDBSchema>> {
  if (!dbPromise) {
    dbPromise = openDB<TrainingMemoDBSchema>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('exercises')) {
          const exStore = db.createObjectStore('exercises', { keyPath: 'id' });
          exStore.createIndex('by-bodyPart', 'bodyPart');
        }
        if (!db.objectStoreNames.contains('workouts')) {
          const wStore = db.createObjectStore('workouts', { keyPath: 'id' });
          wStore.createIndex('by-date', 'date');
        }
        if (!db.objectStoreNames.contains('templates')) {
          db.createObjectStore('templates', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('meta')) {
          db.createObjectStore('meta', { keyPath: 'key' });
        }
      },
    });
  }
  return dbPromise;
}

/** テスト用：DB接続キャッシュを閉じてリセット */
export async function resetDbForTest(): Promise<void> {
  if (dbPromise) {
    const db = await dbPromise;
    db.close();
    dbPromise = null;
  }
  await new Promise<void>((resolve, reject) => {
    const req = indexedDB.deleteDatabase(DB_NAME);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
    req.onblocked = () => resolve();
  });
}

/** 初回起動時にデフォルト種目・設定を投入する */
export async function initializeDatabaseIfNeeded(): Promise<void> {
  const db = await getDb();
  const seeded = await db.get('meta', 'initialized');
  if (seeded) return;

  const existingExercises = await db.count('exercises');
  const tx = db.transaction(['exercises', 'meta'], 'readwrite');
  if (existingExercises === 0) {
    const defaults = createDefaultExercises();
    for (const ex of defaults) {
      await tx.objectStore('exercises').put(ex);
    }
  }
  const existingSettings = await tx.objectStore('meta').get('settings');
  if (!existingSettings) {
    await tx.objectStore('meta').put({ key: 'settings', value: DEFAULT_SETTINGS });
  }
  await tx.objectStore('meta').put({ key: 'initialized', value: true });
  await tx.done;
}

// --- Settings & Meta ---

export async function loadSettings(): Promise<AppSettings> {
  const db = await getDb();
  const record = await db.get('meta', 'settings');
  if (!record || typeof record.value !== 'object' || record.value === null) {
    return { ...DEFAULT_SETTINGS };
  }
  return { ...DEFAULT_SETTINGS, ...(record.value as Partial<AppSettings>) };
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  const db = await getDb();
  await db.put('meta', { key: 'settings', value: settings });
}

export async function loadLastEmomPlan(): Promise<EmomPlan | null> {
  const db = await getDb();
  const record = await db.get('meta', 'lastEmomPlan');
  if (!record || typeof record.value !== 'object' || record.value === null) {
    return null;
  }
  return record.value as EmomPlan;
}

export async function saveLastEmomPlan(plan: EmomPlan): Promise<void> {
  const db = await getDb();
  await db.put('meta', { key: 'lastEmomPlan', value: plan });
}

// --- Exercises ---

export async function loadAllExercises(): Promise<Exercise[]> {
  const db = await getDb();
  return db.getAll('exercises');
}

export async function saveExercise(exercise: Exercise): Promise<void> {
  const db = await getDb();
  await db.put('exercises', exercise);
}

export async function deleteExercise(id: string): Promise<void> {
  const db = await getDb();
  await db.delete('exercises', id);
}

// --- Workouts ---

export async function loadAllWorkouts(): Promise<Workout[]> {
  const db = await getDb();
  const all = await db.getAll('workouts');
  return all.sort((a, b) => {
    if (a.date !== b.date) return b.date.localeCompare(a.date);
    return b.updatedAt.localeCompare(a.updatedAt);
  });
}

export async function saveWorkout(workout: Workout): Promise<void> {
  const db = await getDb();
  await db.put('workouts', workout);
}

export async function deleteWorkout(id: string): Promise<void> {
  const db = await getDb();
  await db.delete('workouts', id);
}

// --- Templates ---

export async function loadAllTemplates(): Promise<WorkoutTemplate[]> {
  const db = await getDb();
  const all = await db.getAll('templates');
  return all.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function saveTemplate(template: WorkoutTemplate): Promise<void> {
  const db = await getDb();
  await db.put('templates', template);
}

export async function deleteTemplate(id: string): Promise<void> {
  const db = await getDb();
  await db.delete('templates', id);
}

/** インポート用：全ストアを一括更新（replace または merge） */
export async function bulkImportToDb(
  payload: {
    settings: AppSettings;
    exercises: Exercise[];
    workouts: Workout[];
    templates?: WorkoutTemplate[];
  },
  mode: 'merge' | 'replace',
): Promise<{ importedExercises: number; importedWorkouts: number; importedTemplates: number }> {
  const db = await getDb();
  const tx = db.transaction(['exercises', 'workouts', 'templates', 'meta'], 'readwrite');
  const exStore = tx.objectStore('exercises');
  const wStore = tx.objectStore('workouts');
  const tplStore = tx.objectStore('templates');
  const metaStore = tx.objectStore('meta');

  if (mode === 'replace') {
    await exStore.clear();
    await wStore.clear();
    await tplStore.clear();
  }

  let importedExercises = 0;
  let importedWorkouts = 0;
  let importedTemplates = 0;

  for (const ex of payload.exercises) {
    if (mode === 'merge') {
      const existing = await exStore.get(ex.id);
      if (!existing || ex.updatedAt > existing.updatedAt) {
        await exStore.put(ex);
        importedExercises += 1;
      }
    } else {
      await exStore.put(ex);
      importedExercises += 1;
    }
  }

  for (const w of payload.workouts) {
    if (mode === 'merge') {
      const existing = await wStore.get(w.id);
      if (!existing || w.updatedAt > existing.updatedAt) {
        await wStore.put(w);
        importedWorkouts += 1;
      }
    } else {
      await wStore.put(w);
      importedWorkouts += 1;
    }
  }

  for (const tpl of payload.templates ?? []) {
    if (mode === 'merge') {
      const existing = await tplStore.get(tpl.id);
      if (!existing || tpl.updatedAt > existing.updatedAt) {
        await tplStore.put(tpl);
        importedTemplates += 1;
      }
    } else {
      await tplStore.put(tpl);
      importedTemplates += 1;
    }
  }

  if (mode === 'replace') {
    await metaStore.put({ key: 'settings', value: payload.settings });
  }
  await metaStore.put({ key: 'initialized', value: true });
  await tx.done;

  return { importedExercises, importedWorkouts, importedTemplates };
}
