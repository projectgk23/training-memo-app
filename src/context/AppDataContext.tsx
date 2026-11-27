import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { DEFAULT_SETTINGS } from '../data/defaultExercises';
import {
  deleteExercise as dbDeleteExercise,
  deleteTemplate as dbDeleteTemplate,
  deleteWorkout as dbDeleteWorkout,
  initializeDatabaseIfNeeded,
  loadAllExercises,
  loadAllTemplates,
  loadAllWorkouts,
  loadLastEmomPlan,
  loadSettings,
  saveExercise as dbSaveExercise,
  saveLastEmomPlan as dbSaveLastEmomPlan,
  saveSettings as dbSaveSettings,
  saveTemplate as dbSaveTemplate,
  saveWorkout as dbSaveWorkout,
} from '../services/storage/db';
import type {
  AppSettings,
  EmomPlan,
  Exercise,
  Workout,
  WorkoutTemplate,
} from '../types/workout';

interface AppDataContextValue {
  loading: boolean;
  error: string | null;
  exercises: Exercise[];
  workouts: Workout[];
  templates: WorkoutTemplate[];
  settings: AppSettings;
  lastEmomPlan: EmomPlan | null;
  refreshAll: () => Promise<void>;
  upsertExercise: (exercise: Exercise) => Promise<void>;
  removeExercise: (id: string) => Promise<void>;
  upsertWorkout: (workout: Workout) => Promise<void>;
  removeWorkout: (id: string) => Promise<void>;
  upsertTemplate: (template: WorkoutTemplate) => Promise<void>;
  removeTemplate: (id: string) => Promise<void>;
  updateSettings: (patch: Partial<AppSettings>) => Promise<void>;
  persistLastEmomPlan: (plan: EmomPlan) => Promise<void>;
}

const AppDataContext = createContext<AppDataContextValue | null>(null);

export const AppDataProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [workouts, setWorkouts] = useState<Workout[]>([]);
  const [templates, setTemplates] = useState<WorkoutTemplate[]>([]);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [lastEmomPlan, setLastEmomPlan] = useState<EmomPlan | null>(null);

  const refreshAll = useCallback(async () => {
    try {
      await initializeDatabaseIfNeeded();
      const [loadedExercises, loadedWorkouts, loadedTemplates, loadedSettings, loadedEmom] =
        await Promise.all([
          loadAllExercises(),
          loadAllWorkouts(),
          loadAllTemplates(),
          loadSettings(),
          loadLastEmomPlan(),
        ]);
      setExercises(loadedExercises);
      setWorkouts(loadedWorkouts);
      setTemplates(loadedTemplates);
      setSettings(loadedSettings);
      setLastEmomPlan(loadedEmom);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'データの読み込みに失敗しました');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshAll();
  }, [refreshAll]);

  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [settings.theme]);

  const upsertExercise = useCallback(async (exercise: Exercise) => {
    setExercises((prev) => {
      const exists = prev.some((e) => e.id === exercise.id);
      if (exists) {
        return prev.map((e) => (e.id === exercise.id ? exercise : e));
      }
      return [...prev, exercise];
    });
    await dbSaveExercise(exercise);
  }, []);

  const removeExercise = useCallback(async (id: string) => {
    setExercises((prev) => prev.filter((e) => e.id !== id));
    await dbDeleteExercise(id);
  }, []);

  const upsertWorkout = useCallback(async (workout: Workout) => {
    setWorkouts((prev) => {
      const filtered = prev.filter((w) => w.id !== workout.id);
      return [workout, ...filtered].sort((a, b) => {
        if (a.date !== b.date) return b.date.localeCompare(a.date);
        return b.updatedAt.localeCompare(a.updatedAt);
      });
    });
    await dbSaveWorkout(workout);
  }, []);

  const removeWorkout = useCallback(async (id: string) => {
    setWorkouts((prev) => prev.filter((w) => w.id !== id));
    await dbDeleteWorkout(id);
  }, []);

  const upsertTemplate = useCallback(async (template: WorkoutTemplate) => {
    setTemplates((prev) => {
      const filtered = prev.filter((t) => t.id !== template.id);
      return [template, ...filtered].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    });
    await dbSaveTemplate(template);
  }, []);

  const removeTemplate = useCallback(async (id: string) => {
    setTemplates((prev) => prev.filter((t) => t.id !== id));
    await dbDeleteTemplate(id);
  }, []);

  const updateSettings = useCallback(async (patch: Partial<AppSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      void dbSaveSettings(next);
      return next;
    });
  }, []);

  const persistLastEmomPlan = useCallback(async (plan: EmomPlan) => {
    await dbSaveLastEmomPlan(plan);
    setLastEmomPlan(plan);
  }, []);

  return (
    <AppDataContext.Provider
      value={{
        loading,
        error,
        exercises,
        workouts,
        templates,
        settings,
        lastEmomPlan,
        refreshAll,
        upsertExercise,
        removeExercise,
        upsertWorkout,
        removeWorkout,
        upsertTemplate,
        removeTemplate,
        updateSettings,
        persistLastEmomPlan,
      }}
    >
      {children}
    </AppDataContext.Provider>
  );
};

export function useAppData(): AppDataContextValue {
  const ctx = useContext(AppDataContext);
  if (!ctx) {
    throw new Error('useAppData must be used inside AppDataProvider');
  }
  return ctx;
}
