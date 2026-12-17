"use client";

import React, { useMemo } from "react";
import { ArrowDownRight, ArrowUpRight, CheckCircle2, Minus, Trophy } from "lucide-react";
import { useAppStore } from "@/lib/store";
import {
  computeSessionPRs,
  findPreviousComparableWorkout,
  formatItalianNumber,
  formatVolume,
  formatWeightWithUnit,
  splitExerciseTitle,
} from "@/lib/format";
import { GHISA_MOTION } from "@/lib/tokens";
import { GhisaButton } from "@/components/ghisa/Primitives";
import type { WorkoutLog } from "@/types/app";

/**
 * Schermata Fine Sessione (Stile "Ghisa"):
 * - Durata, volume totale, serie completate
 * - Confronto con la sessione precedente (volume, durata, serie)
 * - Record personali: card lime con pop elastico (600ms)
 * - Muscoli allenati con barre animate in sequenza
 */
export function SessionSummaryScreen({
  workout,
  onDone,
}: {
  workout: WorkoutLog;
  onDone: () => void;
}) {
  const { state } = useAppStore();
  const unit = state.unit;

  const prs = useMemo(
    () => computeSessionPRs(workout, state.workoutLogs),
    [workout, state.workoutLogs]
  );

  const previous = useMemo(
    () => findPreviousComparableWorkout(workout, state.workoutLogs),
    [workout, state.workoutLogs]
  );

  const musclesTrained = useMemo(() => {
    const map = new Map<string, { sets: number; tonnageKg: number }>();
    for (const ex of workout.exercises) {
      const done = ex.sets.filter((s) => s.completed && !s.isWarmup);
      if (done.length === 0) continue;
      const cur = map.get(ex.targetMuscle) || { sets: 0, tonnageKg: 0 };
      cur.sets += done.length;
      cur.tonnageKg += done.reduce(
        (acc, s) => acc + (s.weight || 0) * (s.reps || 0),
        0
      );
      map.set(ex.targetMuscle, cur);
    }
    return Array.from(map.entries())
      .map(([muscle, data]) => ({ muscle, ...data }))
      .sort((a, b) => b.sets - a.sets);
  }, [workout]);

  const maxMuscleSets = Math.max(1, ...musclesTrained.map((m) => m.sets));

  const volumeDeltaKg = previous
    ? workout.totalTonnage - previous.totalTonnage
    : null;
  const volumeDeltaPct =
    previous && previous.totalTonnage > 0
      ? Math.round((volumeDeltaKg! / previous.totalTonnage) * 100)
      : null;
  const setsDelta = previous
    ? workout.completedSets - previous.completedSets
    : null;
  const durationDelta = previous
    ? workout.durationMinutes - previous.durationMinutes
    : null;

  return (
    <div className="min-h-[100dvh] flex flex-col justify-between bg-[var(--ghisa-bg)] text-[var(--ghisa-text)] px-4 pt-safe pb-safe">
      <div className="space-y-5 pb-6">
        {/* Hero header */}
        <header className="pt-2 space-y-2">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[var(--ghisa-surface)] border border-[var(--ghisa-border-strong)] text-[14px] font-semibold text-[var(--ghisa-accent)]">
            <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
            Sessione completata
          </div>
          <h1 className="font-display text-[48px] uppercase leading-[0.94] text-[var(--ghisa-text)]">
            {workout.sessionTitle}
          </h1>
          <p className="text-[15px] text-[var(--ghisa-text-muted)]">
            {workout.microcycleLabel}
            {workout.outcome ? ` · ${workout.outcome}` : ""}
          </p>
        </header>

        {/* Elastic Lime PR Card (600ms pop) */}
        {prs.length > 0 && (
          <section
            aria-label="Nuovi record personali"
            className="animate-pr-pop rounded-[28px] bg-[var(--ghisa-accent)] text-[var(--ghisa-on-accent)] p-5 space-y-3"
          >
            <div className="flex items-center gap-2.5">
              <Trophy className="w-7 h-7 shrink-0" aria-hidden="true" />
              <div>
                <h2 className="font-display text-[30px] uppercase leading-none">
                  {prs.length === 1
                    ? "Nuovo record!"
                    : `${prs.length} nuovi record!`}
                </h2>
                <p className="text-[14px] font-semibold opacity-80">
                  1RM stimato migliorato in questa sessione
                </p>
              </div>
            </div>

            <div className="space-y-2 pt-1">
              {prs.map((pr) => (
                <div
                  key={pr.exerciseId}
                  className="px-3.5 py-2.5 rounded-[16px] bg-[#101300]/10 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-[15px] font-bold truncate">
                      {splitExerciseTitle(pr.exerciseName).headline}
                    </div>
                    <div className="text-[14px] font-semibold tabular-nums">
                      {formatWeightWithUnit(pr.weightKg, unit)} × {pr.reps}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-display text-[26px] leading-none">
                      {formatWeightWithUnit(pr.e1rmKg, unit)}
                    </div>
                    {pr.prevBestE1rmKg !== null && (
                      <div className="text-[14px] font-semibold opacity-80 tabular-nums">
                        prima {formatWeightWithUnit(pr.prevBestE1rmKg, unit)}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Primary Metrics Grid */}
        <section
          aria-label="Statistiche sessione"
          className="grid grid-cols-2 gap-3"
        >
          <div className="ghisa-card p-4 space-y-1">
            <span className="text-[14px] font-semibold uppercase tracking-wider text-[var(--ghisa-text-muted)]">
              Volume totale
            </span>
            <div className="font-display text-[42px] leading-none text-[var(--ghisa-text)]">
              {formatVolume(workout.totalTonnage, unit)}
            </div>
          </div>

          <div className="ghisa-card p-4 space-y-1">
            <span className="text-[14px] font-semibold uppercase tracking-wider text-[var(--ghisa-text-muted)]">
              Durata
            </span>
            <div className="font-display text-[42px] leading-none text-[var(--ghisa-text)]">
              {workout.durationMinutes} min
            </div>
            <div className="text-[14px] text-[var(--ghisa-text-muted)] tabular-nums">
              {workout.completedSets}{" "}
              {workout.completedSets === 1
                ? "serie completata"
                : "serie completate"}
            </div>
          </div>
        </section>

        {/* Comparison vs Previous Session */}
        <section aria-label="Confronto con la volta precedente" className="ghisa-card p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-[24px] uppercase leading-none">
              Confronto precedente
            </h2>
            {previous && (
              <span className="text-[14px] text-[var(--ghisa-text-muted)]">
                {new Date(previous.completedAt).toLocaleDateString("it-IT", {
                  day: "numeric",
                  month: "short",
                })}
              </span>
            )}
          </div>

          {previous && volumeDeltaKg !== null ? (
            <div className="grid grid-cols-3 gap-2.5">
              <DeltaTile
                label="Volume"
                deltaText={
                  volumeDeltaPct !== null
                    ? `${volumeDeltaPct > 0 ? "+" : ""}${volumeDeltaPct}%`
                    : `${volumeDeltaKg > 0 ? "+" : ""}${formatVolume(
                        volumeDeltaKg,
                        unit
                      )}`
                }
                subText={`${volumeDeltaKg > 0 ? "+" : ""}${formatItalianNumber(
                  volumeDeltaKg,
                  0,
                  true
                )} kg`}
                direction={
                  volumeDeltaKg > 0 ? "up" : volumeDeltaKg < 0 ? "down" : "flat"
                }
              />
              <DeltaTile
                label="Serie"
                deltaText={`${setsDelta && setsDelta > 0 ? "+" : ""}${setsDelta ?? 0}`}
                subText={`prima ${previous.completedSets}`}
                direction={
                  (setsDelta ?? 0) > 0
                    ? "up"
                    : (setsDelta ?? 0) < 0
                    ? "down"
                    : "flat"
                }
              />
              <DeltaTile
                label="Durata"
                deltaText={`${durationDelta && durationDelta > 0 ? "+" : ""}${
                  durationDelta ?? 0
                }m`}
                subText={`prima ${previous.durationMinutes}m`}
                direction="flat"
              />
            </div>
          ) : (
            <p className="text-[15px] text-[var(--ghisa-text-muted)]">
              Prima sessione registrata su questa scheda: dalla prossima volta vedrai il confronto diretto su volume, serie e durata.
            </p>
          )}
        </section>

        {/* Muscles Trained */}
        <section aria-label="Muscoli allenati" className="ghisa-card p-5 space-y-3.5">
          <h2 className="font-display text-[24px] uppercase leading-none">
            Muscoli allenati
          </h2>
          {musclesTrained.length > 0 ? (
            <div className="space-y-3">
              {musclesTrained.map((m, idx) => {
                const widthPct = Math.max(
                  12,
                  Math.round((m.sets / maxMuscleSets) * 100)
                );
                return (
                  <div key={m.muscle} className="space-y-1.5">
                    <div className="flex items-center justify-between text-[15px]">
                      <span className="font-semibold text-[var(--ghisa-text)]">
                        {m.muscle}
                      </span>
                      <span className="font-display text-[20px] text-[var(--ghisa-accent)]">
                        {m.sets} {m.sets === 1 ? "serie" : "serie"}
                      </span>
                    </div>
                    <div className="h-3 w-full rounded-full bg-[var(--ghisa-border)] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[var(--ghisa-accent)] animate-set-bar"
                        style={{
                          width: `${widthPct}%`,
                          transitionDelay: `${idx * GHISA_MOTION.chartBarStaggerMs}ms`,
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-[15px] text-[var(--ghisa-text-muted)]">
              Nessuna serie lavorativa registrata in questa sessione.
            </p>
          )}
        </section>
      </div>

      {/* Thumb-zone Done CTA */}
      <div className="pt-2 pb-2">
        <GhisaButton variant="primary" size="rest" fullWidth onClick={onDone}>
          Torna alla Home
        </GhisaButton>
      </div>
    </div>
  );
}

function DeltaTile({
  label,
  deltaText,
  subText,
  direction,
}: {
  label: string;
  deltaText: string;
  subText: string;
  direction: "up" | "down" | "flat";
}) {
  const accent =
    direction === "up"
      ? "text-[var(--ghisa-accent)]"
      : direction === "down"
      ? "text-[var(--ghisa-text-muted)]"
      : "text-[var(--ghisa-text)]";

  return (
    <div className="p-3 rounded-[18px] bg-[var(--ghisa-bg)] border border-[var(--ghisa-border)] space-y-1">
      <div className="text-[14px] text-[var(--ghisa-text-muted)]">{label}</div>
      <div className={`font-display text-[26px] leading-none flex items-center gap-0.5 ${accent}`}>
        {direction === "up" && <ArrowUpRight className="w-5 h-5 shrink-0" aria-hidden="true" />}
        {direction === "down" && <ArrowDownRight className="w-5 h-5 shrink-0" aria-hidden="true" />}
        {direction === "flat" && <Minus className="w-4 h-4 shrink-0 text-[var(--ghisa-text-muted)]" aria-hidden="true" />}
        <span>{deltaText}</span>
      </div>
      <div className="text-[14px] text-[var(--ghisa-text-muted)] truncate tabular-nums">
        {subText}
      </div>
    </div>
  );
}
