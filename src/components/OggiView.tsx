"use client";

import React from "react";
import {
  Check,
  ChefHat,
  Cloud,
  CloudOff,
  Dumbbell,
  HardDrive,
  Moon,
  Play,
  Plus,
  RefreshCw,
  Sun,
  Utensils,
} from "lucide-react";
import { DAY_ORDER, getTodayDayKey } from "@/data/chef-recipes";
import {
  calculateSessionSetsCount,
  getTodayIso,
  groupExercisesByJumpSet,
} from "@/lib/rpe";
import { useAppStore } from "@/lib/store";
import { MacroRings } from "@/components/MacroRings";
import type { TabKey } from "@/components/AppShell";

const QUICK_ADD_PRESETS = [
  { label: "+Colazione", protein: 40, carbs: 45, fat: 18 },
  { label: "+Whey / Shake", protein: 35, carbs: 5, fat: 2 },
  { label: "+Post-WO", protein: 35, carbs: 50, fat: 5 },
  { label: "+Grassi / Olio", protein: 0, carbs: 0, fat: 15 },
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

  const todayIso = getTodayIso();
  const todayDayKey = getTodayDayKey();
  const dayLabel =
    DAY_ORDER.find((d) => d.key === todayDayKey)?.label || "Oggi";

  const hour = new Date().getHours();
  const greeting =
    hour < 13
      ? "Buongiorno"
      : hour < 18
      ? "Buon pomeriggio"
      : "Buonasera";
  const firstName = state.athlete.name.split(" ")[0] || "Gianmaria";

  // Active microcycle & next incomplete session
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

  const nextJumpGroups = nextSession
    ? groupExercisesByJumpSet(nextSession.exercises)
    : [];
  const nextMuscles = nextSession
    ? Array.from(new Set(nextSession.exercises.map((e) => e.targetMuscle))).slice(
        0,
        4
      )
    : [];

  // Macro today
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

  // Chef today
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

  return (
    <div className="space-y-4">
      {/* Top Header */}
      <header className="flex items-start justify-between gap-3 pt-1">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-tertiary)] capitalize">
            {formattedDate}
          </p>
          <h1 className="text-2xl font-bold tracking-tight">
            {greeting}, {firstName}
          </h1>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <SyncBadge status={syncStatus} />
          <button
            type="button"
            onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
            aria-label="Cambia tema Chiaro/Scuro"
            className="w-9 h-9 rounded-full card-surface flex items-center justify-center active:scale-95 transition"
          >
            {resolvedTheme === "dark" ? (
              <Sun className="w-4 h-4 text-[#FF9F0A]" />
            ) : (
              <Moon className="w-4 h-4 text-[#5E5CE6]" />
            )}
          </button>
        </div>
      </header>

      {/* Hero Next Workout Card */}
      {activeMc && nextSession && (
        <section className="card-surface p-4 relative overflow-hidden">
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5E5CE6] bg-[#5E5CE6]/10 px-2.5 py-1 rounded-full">
              <Dumbbell className="w-3.5 h-3.5" />
              {activeMc.label} · {completedInMc.size}/{activeMc.sessions.length}
            </span>
            <span className="text-xs font-medium text-[var(--text-secondary)] tabular-nums">
              {calculateSessionSetsCount(nextSession)} serie · {nextJumpGroups.length}{" "}
              Jump Set
            </span>
          </div>

          <h2 className="text-lg font-bold tracking-tight">
            {state.activeDraft
              ? `In corso: ${state.activeDraft.sessionTitle}`
              : `Prossima: ${nextSession.title}`}
          </h2>

          <div className="flex flex-wrap gap-1.5 mt-2 mb-4">
            {nextMuscles.map((m) => (
              <span
                key={m}
                className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-[var(--bg-subtle)] text-[var(--text-secondary)]"
              >
                {m}
              </span>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                if (state.activeDraft) {
                  onNavigateTab("palestra");
                } else {
                  onStartNextWorkout(activeMc.id, nextSession.id);
                }
              }}
              className="flex-1 py-3 px-4 rounded-2xl bg-[#007AFF] text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-sm active:scale-[0.98] transition"
            >
              <Play className="w-4 h-4 fill-current" />
              {state.activeDraft ? "Riprendi Allenamento" : "Inizia Allenamento"}
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab("palestra")}
              className="px-3.5 py-3 rounded-2xl bg-[var(--bg-subtle)] text-xs font-semibold text-[var(--text-primary)] active:scale-95 transition"
            >
              Scheda
            </button>
          </div>
        </section>
      )}

      {/* Macro Rings Card (Easy mode, surplus-friendly) */}
      <section className="card-surface p-4">
        <div className="flex items-center justify-between gap-2 mb-3">
          <div>
            <h2 className="text-base font-bold">Macro di Oggi</h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Target indicativo · Più mangi meglio è 💪
            </p>
          </div>
          <div className="inline-flex rounded-full p-0.5 bg-[var(--bg-subtle)]">
            {(["weekday", "weekend"] as const).map((pid) => {
              const active = macroDay.profileId === pid;
              return (
                <button
                  key={pid}
                  type="button"
                  onClick={() => setDayMacroProfile(todayIso, pid)}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition ${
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

        <div className="mt-3.5 pt-3 border-t border-[var(--border-subtle)]">
          <div className="text-[11px] font-semibold text-[var(--text-tertiary)] uppercase tracking-wider mb-2">
            Aggiunta rapida 1-tap
          </div>
          <div className="flex flex-wrap gap-1.5">
            {QUICK_ADD_PRESETS.map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() =>
                  addMacroEntry({
                    label: p.label.replace("+", ""),
                    protein: p.protein,
                    carbs: p.carbs,
                    fat: p.fat,
                    kcal: p.protein * 4 + p.carbs * 4 + p.fat * 9,
                    source: "quick",
                  })
                }
                className="px-3 py-1.5 rounded-full bg-[var(--bg-subtle)] hover:bg-[#007AFF]/12 text-xs font-semibold text-[var(--text-primary)] active:scale-95 transition flex items-center gap-1"
              >
                <Plus className="w-3 h-3 text-[#007AFF]" />
                {p.label.replace("+", "")}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* A Tavola Oggi (per 5) */}
      <section className="card-surface p-4">
        <div className="flex items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-[#FF9F0A]/15 text-[#FF9F0A] flex items-center justify-center">
              <ChefHat className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold">
                A Tavola Oggi · {dayLabel}
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Idee per {state.athlete.householdSize} persone + il tuo adattamento
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab("dieta")}
            className="text-xs font-semibold text-[#007AFF]"
          >
            Apri Chef →
          </button>
        </div>

        <div className="space-y-2.5">
          {[
            { slotLabel: "Pranzo", recipe: pranzoRecipe },
            { slotLabel: "Cena", recipe: cenaRecipe },
          ].map(({ slotLabel, recipe }) => {
            if (!recipe) return null;
            const logged = loggedRecipeIds.has(recipe.id);
            return (
              <div key={slotLabel} className="card-elevated p-3 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#FF9F0A]">
                      {slotLabel} · {recipe.prepMinutes} min
                    </span>
                    <h3 className="text-sm font-bold leading-snug">
                      {recipe.title}
                    </h3>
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
                    className={`shrink-0 px-2.5 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1 active:scale-95 transition ${
                      logged
                        ? "bg-[#34C759]/15 text-[#34C759]"
                        : "bg-[#007AFF] text-white"
                    }`}
                  >
                    {logged ? (
                      <>
                        <Check className="w-3.5 h-3.5" /> Segnato
                      </>
                    ) : (
                      <>
                        <Utensils className="w-3.5 h-3.5" /> +Macro
                      </>
                    )}
                  </button>
                </div>

                <div className="text-xs text-[var(--text-secondary)] bg-[var(--bg-card)] rounded-xl px-2.5 py-2 border border-[var(--border-subtle)]">
                  <span className="font-semibold text-[#5E5CE6]">
                    Per Gianmaria:{" "}
                  </span>
                  {recipe.gianmariaTweak}
                  <div className="mt-1 text-[11px] font-semibold tabular-nums text-[var(--text-tertiary)]">
                    ~{recipe.gianmariaMacros.kcal} kcal ·{" "}
                    {recipe.gianmariaMacros.protein}P ·{" "}
                    {recipe.gianmariaMacros.carbs}C · {recipe.gianmariaMacros.fat}G
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

function SyncBadge({ status }: { status: string }) {
  if (status === "synced") {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#34C759]/15 text-[#34C759]">
        <Cloud className="w-3.5 h-3.5" /> Cloud
      </span>
    );
  }
  if (status === "syncing") {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#007AFF]/15 text-[#007AFF]">
        <RefreshCw className="w-3 h-3 animate-spin" /> Sync
      </span>
    );
  }
  if (status === "offline") {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#FF9F0A]/15 text-[#FF9F0A]">
        <CloudOff className="w-3.5 h-3.5" /> Offline
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[var(--bg-subtle)] text-[var(--text-secondary)]">
      <HardDrive className="w-3.5 h-3.5" /> Locale
    </span>
  );
}
