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
  { key: "dieta", label: "Chef & Dieta", icon: UtensilsCrossed },
  { key: "progressi", label: "Progressi", icon: TrendingUp },
];

export function AppShell({
  activeTab,
  onSelectTab,
  hasActiveWorkout,
  hideChrome,
  onResumeWorkout,
  children,
}: {
  activeTab: TabKey;
  onSelectTab: (tab: TabKey) => void;
  hasActiveWorkout: boolean;
  hideChrome?: boolean;
  onResumeWorkout: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen flex flex-col max-w-lg mx-auto relative">
      <main
        className={`flex-1 px-4 pt-safe ${hideChrome ? "pb-6" : "pb-28"}`}
      >
        {children}
      </main>

      {!hideChrome && hasActiveWorkout && activeTab !== "palestra" && (
        <div className="fixed bottom-[82px] left-0 right-0 z-30 px-4 max-w-lg mx-auto pointer-events-none">
          <button
            type="button"
            onClick={onResumeWorkout}
            className="pointer-events-auto w-full flex items-center justify-between px-4 py-3 rounded-2xl bg-[var(--text-primary)] text-[var(--bg-canvas)] shadow-lg active:scale-[0.98] transition"
          >
            <div className="flex items-center gap-2.5">
              <span className="w-2 h-2 rounded-full bg-[#34C759] animate-pulse" />
              <span className="text-sm font-semibold">
                Allenamento in corso · Riprendi
              </span>
            </div>
            <Activity className="w-4 h-4 opacity-80" />
          </button>
        </div>
      )}

      {!hideChrome && (
        <nav
          aria-label="Navigazione"
          className="fixed bottom-0 left-0 right-0 z-40 glass-bar pb-safe"
        >
          <div className="max-w-lg mx-auto grid grid-cols-4 px-2 pt-2 pb-1">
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
                      ? "text-[var(--accent-primary)]"
                      : "text-[var(--text-tertiary)]"
                  }`}
                >
                  <Icon
                    className={`w-[22px] h-[22px] mb-0.5 ${
                      active ? "stroke-[2.2]" : "stroke-[1.75]"
                    }`}
                  />
                  <span className="text-[10.5px] font-semibold tracking-tight">
                    {t.label}
                  </span>
                </button>
              );
            })}
          </div>
        </nav>
      )}
    </div>
  );
}
