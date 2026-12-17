"use client";

import React, { useMemo, useState } from "react";
import {
  Activity,
  Calendar,
  ChevronRight,
  Cloud,
  CloudOff,
  HardDrive,
  Play,
  Plus,
  RefreshCw,
  Trophy,
  UtensilsCrossed,
} from "lucide-react";
import { calculateSessionSetsCount, getTodayIso } from "@/lib/rpe";
import { useAppStore } from "@/lib/store";
import {
  findLatestRecord,
  formatDateShortIt,
  formatSessionElapsed,
  formatWeightWithUnit,
  splitExerciseTitle,
} from "@/lib/format";
import { BottomSheet } from "@/components/BottomSheet";
import { GhisaButton } from "@/components/ghisa/Primitives";
import type { TabKey } from "@/components/AppShell";

const QUICK_MEAL_PRESETS = [
  { label: "Colazione Proteica", sub: "40P · 45C · 18G", protein: 40, carbs: 45, fat: 18 },
  { label: "Shake Whey / Yogurt", sub: "35P · 5C · 2G", protein: 35, carbs: 5, fat: 2 },
  { label: "Pre / Post Allenamento", sub: "35P · 55C · 5G", protein: 35, carbs: 55, fat: 5 },
  { label: "Extra Grassi (Olio / Noci)", sub: "0P · 0C · 15G", protein: 0, carbs: 0, fat: 15 },
];

const WEEKDAY_HEADERS = ["L", "M", "M", "G", "V", "S", "D"];

function toLocalDateIso(dt: Date): string {
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, "0");
  const d = String(dt.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function OggiView({
  onNavigateTab,
  onStartNextWorkout,
}: {
  onNavigateTab: (tab: TabKey) => void;
  onStartNextWorkout: (microcycleId: string, sessionId: string) => void;
}) {
  const {
    state,
    syncStatus,
    setUnit,
    getMacroDay,
    addMacroEntry,
  } = useAppStore();

  const unit = state.unit;
  const [showMealSheet, setShowMealSheet] = useState(false);
  const [mLabel, setMLabel] = useState("");
  const [mP, setMP] = useState("");
  const [mC, setMC] = useState("");
  const [mF, setMF] = useState("");

  const todayIso = getTodayIso();
  const hour = new Date().getHours();
  const greeting =
    hour < 13 ? "Buongiorno" : hour < 18 ? "Buon pomeriggio" : "Buonasera";
  const firstName = state.athlete.name.split(" ")[0] || "Gianmaria";

  const activeMc =
    state.microcycles.find((m) => m.id === state.activeMicrocycleId) ||
    state.microcycles[0];

  const completedInMc = useMemo(
    () =>
      new Set(
        state.workoutLogs
          .filter((w) => w.microcycleId === activeMc?.id)
          .map((w) => w.sessionId)
      ),
    [state.workoutLogs, activeMc?.id]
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

  const latestRecord = useMemo(
    () => findLatestRecord(state.workoutLogs),
    [state.workoutLogs]
  );

  // Build 4-week (28-day, Mon..Sun) consistency calendar ending on Sunday of the current week
  const consistency = useMemo(() => {
    const workoutDateSet = new Set(
      state.workoutLogs.map((w) => toLocalDateIso(new Date(w.completedAt)))
    );

    const today = new Date();
    today.setHours(12, 0, 0, 0);
    // JS getDay(): Sun=0, Mon=1..Sat=6 -> Mon=0..Sun=6
    const dowMon = (today.getDay() + 6) % 7;
    const endSunday = new Date(today);
    endSunday.setDate(today.getDate() + (6 - dowMon));

    const startMonday = new Date(endSunday);
    startMonday.setDate(endSunday.getDate() - 27);

    const days: Array<{
      iso: string;
      dayNum: number;
      trained: boolean;
      isToday: boolean;
      isFuture: boolean;
    }> = [];

    let trainedCount = 0;
    for (let i = 0; i < 28; i++) {
      const d = new Date(startMonday);
      d.setDate(startMonday.getDate() + i);
      const iso = toLocalDateIso(d);
      const trained = workoutDateSet.has(iso);
      if (trained) trainedCount += 1;
      days.push({
        iso,
        dayNum: d.getDate(),
        trained,
        isToday: iso === todayIso,
        isFuture: d.getTime() > today.getTime(),
      });
    }

    // Active weeks streak (consecutive weeks with >= 1 workout counting back from current week)
    let activeWeeks = 0;
    for (let w = 3; w >= 0; w--) {
      const slice = days.slice(w * 7, w * 7 + 7);
      if (slice.some((d) => d.trained)) {
        activeWeeks += 1;
      } else if (w < 3) {
        break;
      }
    }

    return { days, trainedCount, activeWeeks };
  }, [state.workoutLogs, todayIso]);

  // Draft stats if interrupted session exists
  const draftStats = useMemo(() => {
    const d = state.activeDraft;
    if (!d) return null;
    const total = d.exercises.reduce((a, e) => a + e.sets.length, 0);
    const done = d.exercises.reduce(
      (a, e) => a + e.sets.filter((s) => s.completed).length,
      0
    );
    return {
      title: d.sessionTitle,
      done,
      total,
      elapsed: formatSessionElapsed(d.startedAt),
    };
  }, [state.activeDraft]);

  // Compact Macro summary (keeps existing Chef & Dieta connected cleanly)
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
      <header className="flex items-end justify-between gap-2 pt-1">
        <div className="min-w-0">
          <p className="text-[14px] font-semibold uppercase tracking-wider text-[var(--ghisa-text-muted)]">
            {greeting} · <span className="capitalize">{formattedDate}</span>
          </p>
          <h1 className="font-display text-[44px] uppercase leading-[0.94] mt-1 truncate">
            {firstName}
          </h1>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setUnit(unit === "kg" ? "lb" : "kg")}
            aria-label={`Unità peso attuale ${unit}. Tocca per passare a ${
              unit === "kg" ? "libbre" : "chilogrammi"
            }`}
            className="ghisa-pressable min-h-[48px] px-3.5 rounded-full bg-[var(--ghisa-surface)] border border-[var(--ghisa-border-strong)] font-display text-[18px] uppercase text-[var(--ghisa-accent)]"
          >
            {unit}
          </button>
          <button
            type="button"
            onClick={() => onNavigateTab("progressi")}
            aria-label="Stato sincronizzazione e impostazioni"
            className="ghisa-pressable w-12 h-12 rounded-full bg-[var(--ghisa-surface)] border border-[var(--ghisa-border-strong)] flex items-center justify-center"
          >
            <SyncDotIcon status={syncStatus} />
          </button>
        </div>
      </header>

      {/* Interrupted Session Resume Banner */}
      {draftStats && (
        <section
          aria-label="Ripresa sessione interrotta"
          className="rounded-[28px] bg-[var(--ghisa-surface)] border-2 border-[var(--ghisa-accent)] p-5 space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2 text-[14px] font-bold uppercase tracking-wider text-[var(--ghisa-accent)]">
              <Activity className="w-4 h-4" aria-hidden="true" />
              Sessione interrotta
            </span>
            <span className="text-[14px] font-semibold text-[var(--ghisa-text-muted)] tabular-nums">
              {draftStats.done}/{draftStats.total} serie · {draftStats.elapsed}
            </span>
          </div>

          <h2 className="font-display text-[36px] uppercase leading-none text-[var(--ghisa-text)]">
            {draftStats.title}
          </h2>

          <GhisaButton
            variant="primary"
            size="rest"
            fullWidth
            onClick={() => onNavigateTab("palestra")}
          >
            <Play className="w-6 h-6 fill-current" aria-hidden="true" />
            Riprendi
          </GhisaButton>
        </section>
      )}

      {/* Hero Card: Scheda del Giorno + "Inizia allenamento" */}
      {activeMc && nextSession && !draftStats && (
        <section
          aria-label="Allenamento del giorno"
          className="ghisa-panel p-5 space-y-4"
        >
          <div className="flex items-center justify-between gap-2 text-[14px]">
            <span className="font-bold uppercase tracking-wider text-[var(--ghisa-accent)]">
              {activeMc.label}
            </span>
            <span className="text-[var(--ghisa-text-muted)] font-semibold tabular-nums">
              {completedInMc.size} di {activeMc.sessions.length} completate
            </span>
          </div>

          <div className="space-y-1.5">
            <h2 className="font-display text-[44px] uppercase leading-[0.94] text-[var(--ghisa-text)]">
              {nextSession.title}
            </h2>
            <p className="text-[15px] text-[var(--ghisa-text-muted)]">
              {nextMuscles.join(" · ")} ·{" "}
              <span className="text-[var(--ghisa-text)] font-semibold tabular-nums">
                {calculateSessionSetsCount(nextSession)} serie
              </span>
            </p>
          </div>

          {/* Flat segmented weekly progress bar */}
          <div
            className="grid gap-1.5"
            style={{
              gridTemplateColumns: `repeat(${Math.max(
                1,
                activeMc.sessions.length
              )}, minmax(0, 1fr))`,
            }}
            aria-label={`Avanzamento settimana: ${completedInMc.size} su ${activeMc.sessions.length}`}
          >
            {activeMc.sessions.map((s) => (
              <div
                key={s.id}
                className={`h-2 rounded-full ${
                  completedInMc.has(s.id)
                    ? "bg-[var(--ghisa-accent)]"
                    : "bg-[var(--ghisa-border-strong)]"
                }`}
              />
            ))}
          </div>

          <GhisaButton
            variant="primary"
            size="rest"
            fullWidth
            onClick={() => onStartNextWorkout(activeMc.id, nextSession.id)}
          >
            <Play className="w-6 h-6 fill-current" aria-hidden="true" />
            Inizia allenamento
          </GhisaButton>
        </section>
      )}

      {/* Ultimo Record (PR) */}
      <section aria-label="Ultimo record personale" className="ghisa-card p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Trophy
              className="w-5 h-5 text-[var(--ghisa-accent)]"
              aria-hidden="true"
            />
            <h2 className="font-display text-[24px] uppercase leading-none">
              Ultimo record
            </h2>
          </div>
          {latestRecord && (
            <span className="text-[14px] text-[var(--ghisa-text-muted)]">
              {formatDateShortIt(latestRecord.completedAt)}
            </span>
          )}
        </div>

        {latestRecord ? (
          <div className="flex items-center justify-between gap-3 pt-1">
            <div className="min-w-0">
              <div className="text-[16px] font-bold text-[var(--ghisa-text)] truncate">
                {splitExerciseTitle(latestRecord.exerciseName).headline}
              </div>
              <div className="text-[15px] text-[var(--ghisa-text-muted)] tabular-nums mt-0.5">
                {formatWeightWithUnit(latestRecord.weightKg, unit)} ×{" "}
                {latestRecord.reps}
                {latestRecord.prevBestE1rmKg !== null
                  ? ` · prima ${formatWeightWithUnit(
                      latestRecord.prevBestE1rmKg,
                      unit
                    )}`
                  : ""}
              </div>
            </div>
            <div className="shrink-0 px-3.5 py-2 rounded-[16px] bg-[var(--ghisa-accent)] text-[var(--ghisa-on-accent)] text-right">
              <div className="text-[14px] font-bold uppercase leading-none opacity-80">
                1RM
              </div>
              <div className="font-display text-[28px] leading-none mt-0.5">
                {formatWeightWithUnit(latestRecord.e1rmKg, unit)}
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-1">
            <p className="text-[15px] text-[var(--ghisa-text-muted)]">
              Nessun record registrato ancora.
            </p>
            <p className="text-[14px] text-[var(--ghisa-text-muted)]">
              Completa la prima sessione: i nuovi record appariranno qui automaticamente.
            </p>
          </div>
        )}
      </section>

      {/* Calendario Costanza (28 giorni) */}
      <section aria-label="Calendario costanza" className="ghisa-card p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Calendar
              className="w-5 h-5 text-[var(--ghisa-accent)] shrink-0"
              aria-hidden="true"
            />
            <h2 className="font-display text-[24px] uppercase leading-none truncate">
              Costanza
            </h2>
          </div>
          <span className="font-display text-[22px] text-[var(--ghisa-accent)] tabular-nums whitespace-nowrap shrink-0">
            {consistency.trainedCount} {consistency.trainedCount === 1 ? "giorno" : "giorni"} / 28
          </span>
        </div>

        {/* Weekday header */}
        <div className="grid grid-cols-7 gap-1.5 text-center text-[14px] font-semibold text-[var(--ghisa-text-muted)]">
          {WEEKDAY_HEADERS.map((d, i) => (
            <span key={i}>{d}</span>
          ))}
        </div>

        {/* 28-day matrix */}
        <div className="grid grid-cols-7 gap-1.5" role="grid" aria-label="Ultimi 28 giorni di allenamento">
          {consistency.days.map((day) => (
            <div
              key={day.iso}
              role="gridcell"
              aria-label={`${day.iso}: ${
                day.trained ? "allenamento completato" : "riposo"
              }`}
              className={`h-10 rounded-[12px] flex items-center justify-center font-display text-[17px] tabular-nums ${
                day.trained
                  ? "bg-[var(--ghisa-accent)] text-[var(--ghisa-on-accent)]"
                  : day.isFuture
                  ? "bg-[var(--ghisa-bg)] text-[var(--ghisa-border-strong)] border border-[var(--ghisa-border)]"
                  : "bg-[var(--ghisa-border)] text-[var(--ghisa-text-muted)]"
              } ${day.isToday ? "ring-2 ring-[var(--ghisa-text)]" : ""}`}
            >
              {day.dayNum}
            </div>
          ))}
        </div>

        <p className="text-[14px] text-[var(--ghisa-text-muted)]">
          {consistency.trainedCount > 0
            ? `${consistency.activeWeeks} ${
                consistency.activeWeeks === 1
                  ? "settimana attiva consecutiva"
                  : "settimane attive consecutive"
              } · Obiettivo ${state.athlete.weeklySessions} sessioni/sett.`
            : "Inizia oggi la tua serie: ogni giorno completato si accende in lime."}
        </p>
      </section>

      {/* Compact Chef & Macro strip (keeps existing diet module 1 tap away) */}
      <section aria-label="Riepilogo nutrizione" className="ghisa-card p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <UtensilsCrossed
              className="w-5 h-5 text-[var(--ghisa-text-muted)] shrink-0"
              aria-hidden="true"
            />
            <span className="font-display text-[22px] uppercase leading-none truncate">
              Macro di oggi
            </span>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab("dieta")}
            className="ghisa-pressable min-h-[48px] px-3 rounded-[16px] text-[14px] font-semibold text-[var(--ghisa-accent)] flex items-center gap-0.5 shrink-0"
          >
            Chef <ChevronRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2.5 text-[14px] tabular-nums">
          <div className="p-3 rounded-[16px] bg-[var(--ghisa-bg)] border border-[var(--ghisa-border)]">
            <div className="text-[var(--ghisa-text-muted)]">Calorie</div>
            <div className="font-display text-[26px] leading-tight text-[var(--ghisa-text)]">
              {Math.round(totals.kcal)}{" "}
              <span className="text-[16px] text-[var(--ghisa-text-muted)]">
                / {Math.round(target.kcal)}
              </span>
            </div>
          </div>
          <div className="p-3 rounded-[16px] bg-[var(--ghisa-bg)] border border-[var(--ghisa-border)]">
            <div className="text-[var(--ghisa-text-muted)]">Proteine</div>
            <div className="font-display text-[26px] leading-tight text-[var(--ghisa-text)]">
              {Math.round(totals.protein)}g{" "}
              <span className="text-[16px] text-[var(--ghisa-text-muted)]">
                / {Math.round(target.protein)}g
              </span>
            </div>
          </div>
        </div>

        <GhisaButton
          variant="secondary"
          size="md"
          fullWidth
          onClick={() => setShowMealSheet(true)}
        >
          <Plus className="w-5 h-5 text-[var(--ghisa-accent)]" aria-hidden="true" />
          Registra pasto rapido
        </GhisaButton>
      </section>

      {/* Quick Meal BottomSheet */}
      <BottomSheet
        open={showMealSheet}
        title="Registra pasto"
        subtitle="Preset veloci o inserimento manuale"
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
                className="ios-row w-full min-h-[56px] px-4 py-3 flex items-center justify-between text-left active:bg-[var(--ghisa-surface-pressed)]"
              >
                <div>
                  <div className="text-[15px] font-semibold text-[var(--ghisa-text)]">
                    {p.label}
                  </div>
                  <div className="text-[14px] text-[var(--ghisa-text-muted)] tabular-nums">
                    {p.sub}
                  </div>
                </div>
                <Plus className="w-5 h-5 text-[var(--ghisa-accent)]" aria-hidden="true" />
              </button>
            ))}
          </div>

          <form onSubmit={handleManualSubmit} className="space-y-3">
            <div className="text-[14px] font-semibold text-[var(--ghisa-text-muted)]">
              Inserimento manuale
            </div>
            <input
              type="text"
              placeholder="Nome pasto (es. Cena fuori)"
              value={mLabel}
              onChange={(e) => setMLabel(e.target.value)}
              className="w-full min-h-[48px] px-4 rounded-[16px] bg-[var(--ghisa-bg)] border border-[var(--ghisa-border-strong)] text-[var(--ghisa-text)] outline-none"
            />
            <div className="grid grid-cols-3 gap-2">
              <input
                type="number"
                inputMode="numeric"
                placeholder="Pro (g)"
                value={mP}
                onChange={(e) => setMP(e.target.value)}
                className="min-h-[48px] px-3 rounded-[16px] bg-[var(--ghisa-bg)] border border-[var(--ghisa-border-strong)] text-[var(--ghisa-text)] text-center outline-none"
              />
              <input
                type="number"
                inputMode="numeric"
                placeholder="Carbo (g)"
                value={mC}
                onChange={(e) => setMC(e.target.value)}
                className="min-h-[48px] px-3 rounded-[16px] bg-[var(--ghisa-bg)] border border-[var(--ghisa-border-strong)] text-[var(--ghisa-text)] text-center outline-none"
              />
              <input
                type="number"
                inputMode="numeric"
                placeholder="Grassi (g)"
                value={mF}
                onChange={(e) => setMF(e.target.value)}
                className="min-h-[48px] px-3 rounded-[16px] bg-[var(--ghisa-bg)] border border-[var(--ghisa-border-strong)] text-[var(--ghisa-text)] text-center outline-none"
              />
            </div>
            <GhisaButton type="submit" variant="primary" size="lg" fullWidth>
              Aggiungi ai macro
            </GhisaButton>
          </form>
        </div>
      </BottomSheet>
    </div>
  );
}

function SyncDotIcon({ status }: { status: string }) {
  if (status === "synced") {
    return <Cloud className="w-5 h-5 text-[var(--ghisa-accent)]" aria-hidden="true" />;
  }
  if (status === "syncing") {
    return (
      <RefreshCw
        className="w-5 h-5 text-[var(--ghisa-accent)] animate-spin"
        aria-hidden="true"
      />
    );
  }
  if (status === "offline") {
    return <CloudOff className="w-5 h-5 text-[var(--ghisa-text-muted)]" aria-hidden="true" />;
  }
  return <HardDrive className="w-5 h-5 text-[var(--ghisa-text-muted)]" aria-hidden="true" />;
}
