"use client";

import React from "react";
import {
  Activity,
  ClipboardList,
  Flame,
  History,
  TrendingUp,
  UtensilsCrossed,
} from "lucide-react";

export type TabKey = "oggi" | "palestra" | "storico" | "progressi" | "dieta";

const TABS: Array<{
  key: TabKey;
  label: string;
  icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
}> = [
  { key: "oggi", label: "Home", icon: Flame },
  { key: "palestra", label: "Schede", icon: ClipboardList },
  { key: "storico", label: "Storico", icon: History },
  { key: "progressi", label: "Progressi", icon: TrendingUp },
  { key: "dieta", label: "Chef", icon: UtensilsCrossed },
];

export function AppShell({
  activeTab,
  onSelectTab,
  hasActiveWorkout,
  activeSessionTitle,
  hideChrome,
  onResumeWorkout,
  children,
}: {
  activeTab: TabKey;
  onSelectTab: (tab: TabKey) => void;
  hasActiveWorkout: boolean;
  activeSessionTitle?: string;
  hideChrome?: boolean;
  onResumeWorkout: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-[100dvh] flex flex-col max-w-[430px] mx-auto relative bg-[var(--ghisa-bg)] text-[var(--ghisa-text)]">
      <main
        className={`flex-1 ${
          hideChrome ? "px-0 pt-0 pb-0" : "px-4 pt-safe pb-[108px]"
        }`}
      >
        {children}
      </main>

      {!hideChrome &&
        hasActiveWorkout &&
        activeTab !== "palestra" &&
        activeTab !== "oggi" && (
        <div className="fixed bottom-[88px] left-0 right-0 z-30 px-4 max-w-[430px] mx-auto pointer-events-none">
          <button
            type="button"
            onClick={onResumeWorkout}
            className="ghisa-pressable pointer-events-auto w-full min-h-[56px] flex items-center justify-between px-4 py-3 rounded-[24px] bg-[var(--ghisa-accent)] text-[var(--ghisa-on-accent)] border-2 border-[var(--ghisa-accent)]"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <span
                aria-hidden="true"
                className="w-2.5 h-2.5 rounded-full bg-[var(--ghisa-on-accent)] shrink-0"
              />
              <span className="text-[15px] font-bold truncate">
                {activeSessionTitle
                  ? `Riprendi · ${activeSessionTitle}`
                  : "Allenamento in corso · Riprendi"}
              </span>
            </div>
            <Activity className="w-5 h-5 shrink-0" aria-hidden="true" />
          </button>
        </div>
      )}

      {!hideChrome && (
        <nav
          aria-label="Navigazione principale"
          className="fixed bottom-0 left-0 right-0 z-40 bg-[var(--ghisa-bg)] border-t border-[var(--ghisa-border)] pb-safe"
        >
          <div className="max-w-[430px] mx-auto grid grid-cols-5 px-1.5 pt-2 pb-1">
            {TABS.map((t) => {
              const Icon = t.icon;
              const active = activeTab === t.key;
              return (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => onSelectTab(t.key)}
                  aria-current={active ? "page" : undefined}
                  className={`ghisa-pressable min-h-[54px] flex flex-col items-center justify-center gap-1 rounded-[16px] ${
                    active
                      ? "text-[var(--ghisa-accent)] bg-[var(--ghisa-surface)]"
                      : "text-[var(--ghisa-text-muted)]"
                  }`}
                >
                  <Icon
                    aria-hidden={true}
                    className={`w-5 h-5 ${
                      active ? "stroke-[2.4]" : "stroke-[1.9]"
                    }`}
                  />
                  <span className="font-display text-[14px] leading-none tracking-wide uppercase">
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
