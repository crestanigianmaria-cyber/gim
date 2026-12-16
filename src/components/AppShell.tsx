"use client";

import React from "react";
import {
  Activity,
  Dumbbell,
  Flame,
  TrendingUp,
  UtensilsCrossed,
} from "lucide-react";

export type TabKey = "oggi" | "palestra" | "dieta" | "progressi";

const TABS: Array<{
  key: TabKey;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { key: "oggi", label: "Oggi", icon: Flame },
  { key: "palestra", label: "Palestra", icon: Dumbbell },
  { key: "dieta", label: "Dieta & Chef", icon: UtensilsCrossed },
  { key: "progressi", label: "Progressi", icon: TrendingUp },
];

export function AppShell({
  activeTab,
  onSelectTab,
  hasActiveWorkout,
  onResumeWorkout,
  children,
}: {
  activeTab: TabKey;
  onSelectTab: (tab: TabKey) => void;
  hasActiveWorkout: boolean;
  onResumeWorkout: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen flex flex-col max-w-2xl mx-auto relative">
      <main className="flex-1 px-4 pt-safe pb-28">{children}</main>

      {hasActiveWorkout && activeTab !== "palestra" && (
        <div className="fixed bottom-20 left-0 right-0 z-30 px-4 max-w-2xl mx-auto pointer-events-none">
          <button
            type="button"
            onClick={onResumeWorkout}
            className="pointer-events-auto w-full flex items-center justify-between px-4 py-3 rounded-2xl bg-[#5E5CE6] text-white shadow-xl active:scale-[0.99] transition"
          >
            <div className="flex items-center gap-2.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#34C759] animate-pulse" />
              <div className="text-left">
                <div className="text-xs font-medium opacity-85">
                  Allenamento in corso
                </div>
                <div className="text-sm font-bold">Torna alla sessione</div>
              </div>
            </div>
            <Activity className="w-5 h-5" />
          </button>
        </div>
      )}

      <nav
        aria-label="Navigazione principale"
        className="fixed bottom-0 left-0 right-0 z-40 glass-bar pb-safe"
      >
        <div className="max-w-2xl mx-auto grid grid-cols-4 px-2 pt-1.5 pb-1">
          {TABS.map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.key;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => onSelectTab(t.key)}
                className={`flex flex-col items-center justify-center py-1 rounded-xl transition ${
                  active
                    ? "text-[#007AFF]"
                    : "text-[var(--text-tertiary)] hover:text-[var(--text-secondary)]"
                }`}
              >
                <Icon className="w-5 h-5 mb-0.5" />
                <span className="text-[11px] font-semibold leading-tight">
                  {t.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
