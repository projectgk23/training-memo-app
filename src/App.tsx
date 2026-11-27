import React, { useCallback, useState } from 'react';
import { Dumbbell } from 'lucide-react';
import { BottomNav, type AppTab } from './components/BottomNav';
import {
  PrCelebrationToast,
  type PrCelebrationEvent,
} from './components/PrCelebrationToast';
import { RestTimerBar } from './components/RestTimerBar';
import { AppDataProvider, useAppData } from './context/AppDataContext';
import { useEmomTimer } from './hooks/useEmomTimer';
import { useRestTimer } from './hooks/useRestTimer';
import { EmomPage } from './pages/EmomPage';
import { ExercisesPage } from './pages/ExercisesPage';
import { HistoryPage } from './pages/HistoryPage';
import { RecordPage } from './pages/RecordPage';
import { SettingsPage } from './pages/SettingsPage';
import { toLocalDateString } from './utils/dateUtils';
import { playPrCelebration } from './utils/sound';

const AppShell: React.FC = () => {
  const { loading, error, settings } = useAppData();
  const [activeTab, setActiveTab] = useState<AppTab>('record');
  const [selectedDate, setSelectedDate] = useState(() => toLocalDateString());
  const [prEvent, setPrEvent] = useState<PrCelebrationEvent | null>(null);

  const restTimer = useRestTimer({
    defaultSeconds: settings.defaultRestSeconds,
    soundEnabled: settings.soundEnabled,
    vibrationEnabled: settings.vibrationEnabled,
  });

  const emomTimer = useEmomTimer({
    soundEnabled: settings.soundEnabled,
    vibrationEnabled: settings.vibrationEnabled,
  });

  const handlePrAchieved = useCallback(
    (event: PrCelebrationEvent) => {
      setPrEvent(event);
      playPrCelebration(settings.soundEnabled, settings.vibrationEnabled);
    },
    [settings.soundEnabled, settings.vibrationEnabled],
  );

  const handleDismissPr = useCallback(() => {
    setPrEvent(null);
  }, []);

  const isEmomActive =
    emomTimer.phase === 'countdown' ||
    emomTimer.phase === 'running' ||
    emomTimer.phase === 'paused';

  const showRestBar =
    activeTab === 'record' ||
    (activeTab !== 'emom' &&
      (restTimer.status === 'running' ||
        restTimer.status === 'paused' ||
        restTimer.status === 'finished'));

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-slate-600 dark:bg-slate-950 dark:text-slate-300">
        読み込み中...
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-slate-50 p-6 text-center text-rose-600 dark:bg-slate-950 dark:text-rose-400">
        <div className="text-base font-bold">データの初期化に失敗しました</div>
        <div className="text-xs">{error}</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* PR お祝いバナー＆紙吹雪 */}
      <PrCelebrationToast event={prEvent} onDismiss={handleDismissPr} />

      {/* トップバー */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur dark:border-slate-800/80 dark:bg-slate-950/90">
        <div className="mx-auto flex max-w-xl items-center justify-between px-4 py-3">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-xs">
              <Dumbbell className="h-4 w-4" />
            </span>
            <h1 className="text-base font-black tracking-tight">筋トレメモ</h1>
          </div>
          {isEmomActive && activeTab !== 'emom' && (
            <button
              type="button"
              onClick={() => setActiveTab('emom')}
              className="inline-flex items-center gap-1.5 rounded-full bg-violet-600 px-3 py-1 text-xs font-bold text-white shadow animate-pulse"
            >
              EMOM 実行中 R{emomTimer.currentRound}
            </button>
          )}
        </div>
      </header>

      {/* メインコンテンツ */}
      <main className={`mx-auto max-w-xl px-3.5 pt-4 ${showRestBar ? 'pb-40' : 'pb-24'}`}>
        {activeTab === 'record' && (
          <RecordPage
            selectedDate={selectedDate}
            onChangeDate={setSelectedDate}
            onSetCompleted={() => restTimer.start()}
            onOpenEmom={() => setActiveTab('emom')}
            onPrAchieved={handlePrAchieved}
          />
        )}
        {activeTab === 'emom' && (
          <EmomPage
            timer={emomTimer}
            onSavedWorkout={(dateStr) => {
              setSelectedDate(dateStr);
              setActiveTab('record');
            }}
          />
        )}
        {activeTab === 'history' && (
          <HistoryPage
            onOpenDateInRecord={(dateStr) => {
              setSelectedDate(dateStr);
              setActiveTab('record');
            }}
          />
        )}
        {activeTab === 'exercises' && <ExercisesPage />}
        {activeTab === 'settings' && <SettingsPage />}
      </main>

      {showRestBar && <RestTimerBar timer={restTimer} />}

      <BottomNav activeTab={activeTab} onChange={setActiveTab} emomActive={isEmomActive} />
    </div>
  );
};

export const App: React.FC = () => {
  return (
    <AppDataProvider>
      <AppShell />
    </AppDataProvider>
  );
};

export default App;
