"use client";

import React, { useState } from "react";
import {
  Check,
  ChevronRight,
  Cloud,
  CloudOff,
  HardDrive,
  Moon,
  Play,
  Plus,
  RefreshCw,
  Sun,
} from "lucide-react";
import { DAY_ORDER, getTodayDayKey } from "@/data/chef-recipes";
import { calculateSessionSetsCount, getTodayIso } from "@/lib/rpe";
import { useAppStore } from "@/lib/store";
import { BottomSheet } from "@/components/BottomSheet";
import { MacroRings } from "@/components/MacroRings";
import type { TabKey } from "@/components/AppShell";

const QUICK_MEAL_PRESETS = [
  { label: "Colazione Proteica", sub: "40P · 45C · 18G", protein: 40, carbs: 45, fat: 18 },
  { label: "Shake Whey / Yogurt", sub: "35P · 5C · 2G", protein: 35, carbs: 5, fat: 2 },
  { label: "Pre / Post Allenamento", sub: "35P · 55C · 5G", protein: 35, carbs: 55, fat: 5 },
  { label: "Extra Grassi (Olio / Noci)", sub: "0P · 0C · 15G", protein: 0, carbs: 0, fat: 15 },
];

export function OggiView({
  onNavigateTab,
  onStartNextWorkout,
}: {
  onNavigateTab: (tab: TabKey) => void;
  onStartNextWorkout: (microcycleId: string, sessionId: string) => void;
}) {
  const {
    state,
    resolvedTheme,
    allRecipes,
    syncStatus,
    setTheme,
    getMacroDay,
    setDayMacroProfile,
    addMacroEntry,
  } = useAppStore();

  const [showMealSheet, setShowMealSheet] = useState(false);
  const [mLabel, setMLabel] = useState("");
  const [mP, setMP] = useState("");
  const [mC, setMC] = useState("");
  const [mF, setMF] = useState("");

  const todayIso = getTodayIso();
  const todayDayKey = getTodayDayKey();
  const dayLabel =
    DAY_ORDER.find((d) => d.key === todayDayKey)?.label || "Oggi";

  const hour = new Date().getHours();
  const greeting =
    hour < 13 ? "Buongiorno" : hour < 18 ? "Buon pomeriggio" : "Buonasera";
  const firstName = state.athlete.name.split(" ")[0] || "Gianmaria";

  const activeMc =
    state.microcycles.find((m) => m.id === state.activeMicrocycleId) ||
    state.microcycles[0];

  const completedInMc = new Set(
    state.workoutLogs
      .filter((w) => w.microcycleId === activeMc?.id)
      .map((w) => w.sessionId)
  );

  const nextSession =
    activeMc?.sessions.find((s) => !completedInMc.has(s.id)) ||
    activeMc?.sessions[0];

  const nextMuscles = nextSession
    ? Array.from(new Set(nextSession.exercises.map((e) => e.targetMuscle))).slice(
        0,
        3
      )
    : [];

  const macroDay = getMacroDay(todayIso);
  const target = state.macroProfiles[macroDay.profileId];
  const totals = macroDay.entries.reduce(
    (acc, e) => ({
      protein: acc.protein + e.protein,
      carbs: acc.carbs + e.carbs,
      fat: acc.fat + e.fat,
      kcal: acc.kcal + e.kcal,
    }),
    { protein: 0, carbs: 0, fat: 0, kcal: 0 }
  );

  const recipeMap = new Map(allRecipes.map((r) => [r.id, r]));
  const todaySlot = state.chefPlan.days[todayDayKey];
  const pranzoRecipe = todaySlot
    ? recipeMap.get(todaySlot.pranzoRecipeId)
    : undefined;
  const cenaRecipe = todaySlot
    ? recipeMap.get(todaySlot.cenaRecipeId)
    : undefined;

  const loggedRecipeIds = new Set(
    macroDay.entries.map((e) => e.recipeId).filter(Boolean)
  );

  const formattedDate = new Date().toLocaleDateString("it-IT", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const p = Number(mP) || 0;
    const c = Number(mC) || 0;
    const f = Number(mF) || 0;
    if (p + c + f <= 0) return;
    addMacroEntry({
      label: mLabel.trim() || "Pasto rapido",
      protein: p,
      carbs: c,
      fat: f,
      kcal: Math.round(p * 4 + c * 4 + f * 9),
      source: "manual",
    });
    setMLabel("");
    setMP("");
    setMC("");
    setMF("");
    setShowMealSheet(false);
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <header className="flex items-end justify-between gap-3 pt-1">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-tertiary)] capitalize">
            {formattedDate}
          </p>
          <h1 className="text-[28px] font-bold tracking-tight leading-tight mt-0.5">
            {greeting}, {firstName}
          </h1>
        </div>

        <div className="flex items-center gap-2 shrink-0 pb-0.5">
          <button
            type="button"
            onClick={() => onNavigateTab("progressi")}
            title="Stato sincronizzazione"
            className="w-9 h-9 rounded-full card-surface flex items-center justify-center active:scale-95 transition"
          >
            <SyncDotIcon status={syncStatus} />
          </button>
          <button
            type="button"
            onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
            aria-label="Cambia tema"
            className="w-9 h-9 rounded-full card-surface flex items-center justify-center active:scale-95 transition"
          >
            {resolvedTheme === "dark" ? (
              <Sun className="w-[18px] h-[18px] text-[#FF9F0A]" />
            ) : (
              <Moon className="w-[18px] h-[18px] text-[var(--text-secondary)]" />
            )}
          </button>
        </div>
      </header>

      {/* Card 1: Next Workout */}
      {activeMc && nextSession && (
        <section className="card-surface p-5 space-y-4">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-[var(--accent-primary)]">
              {activeMc.label}
            </span>
            <span className="text-[var(--text-tertiary)] font-medium tabular-nums">
              {completedInMc.size} di {activeMc.sessions.length} completate
            </span>
          </div>

          <div className="space-y-1">
            <h2 className="text-[21px] font-bold tracking-tight leading-snug">
              {state.activeDraft
                ? `${state.activeDraft.sessionTitle} in corso`
                : nextSession.title}
            </h2>
            <p className="text-[13px] text-[var(--text-secondary)]">
              {nextMuscles.join(" · ")} · {calculateSessionSetsCount(nextSession)}{" "}
              serie
            </p>
          </div>

          {/* Slim weekly progress bar */}
          <div className="h-1.5 w-full rounded-full bg-[var(--bg-subtle)] overflow-hidden">
            <div
              className="h-full rounded-full bg-[#34C759] transition-all duration-500"
              style={{
                width: `${(completedInMc.size / activeMc.sessions.length) * 100}%`,
              }}
            />
          </div>

          <button
            type="button"
            onClick={() => {
              if (state.activeDraft) {
                onNavigateTab("palestra");
              } else {
                onStartNextWorkout(activeMc.id, nextSession.id);
              }
            }}
            className="w-full h-12 rounded-2xl bg-[var(--accent-primary)] text-white font-semibold text-[15px] flex items-center justify-center gap-2 active:scale-[0.98] transition"
          >
            <Play className="w-4 h-4 fill-current" />
            {state.activeDraft ? "Riprendi Allenamento" : "Inizia Allenamento"}
          </button>
        </section>
      )}

      {/* Card 2: Macro Rings */}
      <section className="card-surface p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-[17px] font-bold tracking-tight">Macro di Oggi</h2>
          <div className="inline-flex rounded-full p-0.5 bg-[var(--bg-subtle)]">
            {(["weekday", "weekend"] as const).map((pid) => {
              const active = macroDay.profileId === pid;
              return (
                <button
                  key={pid}
                  type="button"
                  onClick={() => setDayMacroProfile(todayIso, pid)}
                  className={`px-3 py-1 rounded-full text-[11px] font-semibold transition ${
                    active
                      ? "bg-[var(--bg-card)] text-[var(--text-primary)] shadow-xs"
                      : "text-[var(--text-secondary)]"
                  }`}
                >
                  {pid === "weekday" ? "Feriale" : "Weekend"}
                </button>
              );
            })}
          </div>
        </div>

        <MacroRings
          kcal={totals.kcal}
          kcalTarget={target.kcal}
          protein={totals.protein}
          proteinTarget={target.protein}
          carbs={totals.carbs}
          carbsTarget={target.carbs}
          fat={totals.fat}
          fatTarget={target.fat}
        />

        <button
          type="button"
          onClick={() => setShowMealSheet(true)}
          className="w-full h-11 rounded-2xl bg-[var(--bg-subtle)] text-[var(--text-primary)] font-semibold text-sm flex items-center justify-center gap-1.5 active:scale-[0.98] transition"
        >
          <Plus className="w-4 h-4 text-[var(--accent-primary)]" />
          Registra Pasto Rapido
        </button>
      </section>

      {/* Card 3: A Tavola Oggi (per 5) */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-[17px] font-bold tracking-tight">
            A Tavola · {dayLabel} (×{state.athlete.householdSize})
          </h2>
          <button
            type="button"
            onClick={() => onNavigateTab("dieta")}
            className="text-xs font-semibold text-[var(--accent-primary)] flex items-center gap-0.5"
          >
            Chef <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="ios-grouped">
          {[
            { slotLabel: "Pranzo", recipe: pranzoRecipe },
            { slotLabel: "Cena", recipe: cenaRecipe },
          ].map(({ slotLabel, recipe }) => {
            if (!recipe) return null;
            const logged = loggedRecipeIds.has(recipe.id);
            return (
              <div
                key={slotLabel}
                className="ios-row p-4 flex items-center justify-between gap-3"
              >
                <div
                  className="min-w-0 flex-1 cursor-pointer"
                  onClick={() => onNavigateTab("dieta")}
                >
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--accent-warm)]">
                    {slotLabel} · {recipe.prepMinutes} min
                  </div>
                  <div className="text-[15px] font-semibold leading-snug mt-0.5 truncate">
                    {recipe.title}
                  </div>
                  <div className="text-xs text-[var(--text-secondary)] mt-0.5 line-clamp-1">
                    {recipe.gianmariaTweak}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    addMacroEntry({
                      label: `${slotLabel}: ${recipe.title}`,
                      protein: recipe.gianmariaMacros.protein,
                      carbs: recipe.gianmariaMacros.carbs,
                      fat: recipe.gianmariaMacros.fat,
                      kcal: recipe.gianmariaMacros.kcal,
                      source: "chef",
                      recipeId: recipe.id,
                    })
                  }
                  aria-label={`Segna ${slotLabel} nei macro`}
                  className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 transition active:scale-90 ${
                    logged
                      ? "bg-[#34C759]/15 text-[#34C759]"
                      : "bg-[var(--bg-subtle)] text-[var(--accent-primary)]"
                  }`}
                >
                  {logged ? (
                    <Check className="w-5 h-5 stroke-[2.5]" />
                  ) : (
                    <Plus className="w-5 h-5" />
                  )}
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Quick Meal BottomSheet */}
      <BottomSheet
        open={showMealSheet}
        title="Registra Pasto"
        subtitle="1 tap sui preset oppure stima veloce"
        onClose={() => setShowMealSheet(false)}
      >
        <div className="space-y-4">
          <div className="ios-grouped">
            {QUICK_MEAL_PRESETS.map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => {
                  addMacroEntry({
                    label: p.label,
                    protein: p.protein,
                    carbs: p.carbs,
                    fat: p.fat,
                    kcal: p.protein * 4 + p.carbs * 4 + p.fat * 9,
                    source: "quick",
                  });
                  setShowMealSheet(false);
                }}
                className="ios-row w-full px-4 py-3.5 flex items-center justify-between text-left active:bg-[var(--bg-elevated)] transition"
              >
                <div>
                  <div className="text-sm font-semibold">{p.label}</div>
                  <div className="text-xs text-[var(--text-tertiary)] tabular-nums">
                    {p.sub}
                  </div>
                </div>
                <Plus className="w-4 h-4 text-[var(--accent-primary)]" />
              </button>
            ))}
          </div>

          <form onSubmit={handleManualSubmit} className="space-y-2.5">
            <div className="text-xs font-semibold text-[var(--text-secondary)]">
              Inserimento manuale a stima
            </div>
            <input
              type="text"
              placeholder="Nome pasto (es. Cena fuori)"
              value={mLabel}
              onChange={(e) => setMLabel(e.target.value)}
              className="w-full h-11 px-3.5 rounded-xl bg-[var(--bg-elevated)] outline-none"
            />
            <div className="grid grid-cols-3 gap-2">
              <input
                type="number"
                inputMode="numeric"
                placeholder="Pro (g)"
                value={mP}
                onChange={(e) => setMP(e.target.value)}
                className="h-11 px-3 rounded-xl bg-[var(--bg-elevated)] text-center outline-none"
              />
              <input
                type="number"
                inputMode="numeric"
                placeholder="Carbo (g)"
                value={mC}
                onChange={(e) => setMC(e.target.value)}
                className="h-11 px-3 rounded-xl bg-[var(--bg-elevated)] text-center outline-none"
              />
              <input
                type="number"
                inputMode="numeric"
                placeholder="Grassi (g)"
                value={mF}
                onChange={(e) => setMF(e.target.value)}
                className="h-11 px-3 rounded-xl bg-[var(--bg-elevated)] text-center outline-none"
              />
            </div>
            <button
              type="submit"
              className="w-full h-12 rounded-2xl bg-[var(--accent-primary)] text-white font-semibold text-sm"
            >
              Aggiungi ai Macro
            </button>
          </form>
        </div>
      </BottomSheet>
    </div>
  );
}

function SyncDotIcon({ status }: { status: string }) {
  if (status === "synced") {
    return <Cloud className="w-[18px] h-[18px] text-[#34C759]" />;
  }
  if (status === "syncing") {
    return (
      <RefreshCw className="w-[17px] h-[17px] text-[var(--accent-primary)] animate-spin" />
    );
  }
  if (status === "offline") {
    return <CloudOff className="w-[18px] h-[18px] text-[#FF9500]" />;
  }
  return <HardDrive className="w-[17px] h-[17px] text-[var(--text-secondary)]" />;
}
