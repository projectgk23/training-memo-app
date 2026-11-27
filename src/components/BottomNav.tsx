import React from 'react';
import { CalendarDays, Dumbbell, NotebookPen, Settings, Timer } from 'lucide-react';

export type AppTab = 'record' | 'emom' | 'history' | 'exercises' | 'settings';

interface BottomNavProps {
  activeTab: AppTab;
  onChange: (tab: AppTab) => void;
  emomActive?: boolean;
}

const NAV_ITEMS: Array<{ id: AppTab; label: string; icon: React.FC<{ className?: string }> }> = [
  { id: 'record', label: '記録', icon: NotebookPen },
  { id: 'emom', label: 'EMOM', icon: Timer },
  { id: 'history', label: '履歴', icon: CalendarDays },
  { id: 'exercises', label: '種目', icon: Dumbbell },
  { id: 'settings', label: '設定', icon: Settings },
];

export const BottomNav: React.FC<BottomNavProps> = ({ activeTab, onChange, emomActive }) => {
  return (
    <nav
      aria-label="メインナビゲーション"
      className="fixed bottom-0 left-0 right-0 z-40 border-t border-slate-200 bg-white/95 backdrop-blur dark:border-slate-800 dark:bg-slate-950/95 pb-safe"
    >
      <div className="mx-auto flex max-w-xl items-center justify-around px-1 pt-1.5">
        {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
          const isActive = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onChange(id)}
              className={`relative flex flex-1 flex-col items-center gap-0.5 rounded-xl py-1.5 text-xs font-medium transition-colors ${
                isActive
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              <span className="relative">
                <Icon className="h-5 w-5" />
                {id === 'emom' && emomActive && (
                  <span className="absolute -right-1.5 -top-1 flex h-2.5 w-2.5">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                    <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-500" />
                  </span>
                )}
              </span>
              <span>{label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
