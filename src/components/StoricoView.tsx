"use client";

import React, { useMemo, useState } from "react";
import {
  Check,
  ChevronRight,
  Clock,
  Flame,
  History,
  Minus,
  Plus,
  Trash2,
  Trophy,
} from "lucide-react";
import { useAppStore } from "@/lib/store";
import {
  computeSessionPRs,
  formatDateLongIt,
  formatDateShortIt,
  formatItalianNumber,
  formatVolume,
  formatWeightValue,
  formatWeightWithUnit,
  fromDisplayWeight,
  splitExerciseTitle,
  toDisplayStep,
  toDisplayWeight,
} from "@/lib/format";
import { BottomSheet } from "@/components/BottomSheet";
import { GhisaButton, GhisaEmptyState } from "@/components/ghisa/Primitives";
import type { SetLog, WorkoutLog } from "@/types/app";

const RPE_OPTIONS = [6.5, 7, 7.5, 8, 8.5, 9, 9.5, 10];

export function StoricoView({
  onStartWorkout,
}: {
  onStartWorkout?: () => void;
}) {
  const { state, updateWorkoutLog, deleteWorkoutLog } = useAppStore();
  const unit = state.unit;
  const [selectedLogId, setSelectedLogId] = useState<string | null>(null);
  const [editingRpeKey, setEditingRpeKey] = useState<string | null>(null);

  const selectedLog = useMemo(
    () => state.workoutLogs.find((w) => w.id === selectedLogId) || null,
    [state.workoutLogs, selectedLogId]
  );

  // Precompute PR count per session for quick badges in the list
  const prCountByLogId = useMemo(() => {
    const map = new Map<string, number>();
    for (const w of state.workoutLogs) {
      map.set(w.id, computeSessionPRs(w, state.workoutLogs).length);
    }
    return map;
  }, [state.workoutLogs]);

  const totalVolumeAll = useMemo(
    () => state.workoutLogs.reduce((acc, w) => acc + (w.totalTonnage || 0), 0),
    [state.workoutLogs]
  );

  const patchLogSet = (
    logId: string,
    programExerciseId: string,
    setNumber: number,
    patch: Partial<SetLog>
  ) => {
    updateWorkoutLog(logId, (prev) => ({
      ...prev,
      exercises: prev.exercises.map((ex) => {
        if (ex.programExerciseId !== programExerciseId) return ex;
        return {
          ...ex,
          sets: ex.sets.map((st) =>
            st.setNumber === setNumber ? { ...st, ...patch } : st
          ),
        };
      }),
    }));
  };

  const addLogSet = (logId: string, programExerciseId: string) => {
    updateWorkoutLog(logId, (prev) => ({
      ...prev,
      exercises: prev.exercises.map((ex) => {
        if (ex.programExerciseId !== programExerciseId) return ex;
        const last = ex.sets[ex.sets.length - 1];
        const nextSet: SetLog = {
          setNumber: ex.sets.length + 1,
          weight: last?.weight || 0,
          reps: last?.reps || 8,
          rpe: last?.rpe ?? 8.5,
          e1rm: last?.e1rm ?? null,
          completed: true,
          isWarmup: false,
        };
        return { ...ex, sets: [...ex.sets, nextSet] };
      }),
    }));
  };

  const removeLogSet = (
    logId: string,
    programExerciseId: string,
    setNumber: number
  ) => {
    updateWorkoutLog(logId, (prev) => ({
      ...prev,
      exercises: prev.exercises.map((ex) => {
        if (ex.programExerciseId !== programExerciseId) return ex;
        return {
          ...ex,
          sets: ex.sets.filter((st) => st.setNumber !== setNumber),
        };
      }),
    }));
  };

  const displayStep = toDisplayStep(2.5, unit);

  return (
    <div className="space-y-5">
      <header className="pt-1 flex items-end justify-between gap-2">
        <div>
          <p className="text-[14px] font-semibold uppercase tracking-wider text-[var(--ghisa-text-muted)]">
            Registro allenamenti
          </p>
          <h1 className="font-display text-[44px] uppercase leading-none mt-1">
            Storico
          </h1>
        </div>
        {state.workoutLogs.length > 0 && (
          <div className="text-right tabular-nums">
            <div className="font-display text-[28px] leading-none text-[var(--ghisa-accent)]">
              {state.workoutLogs.length}
            </div>
            <div className="text-[14px] text-[var(--ghisa-text-muted)]">
              {state.workoutLogs.length === 1 ? "sessione" : "sessioni"}
            </div>
          </div>
        )}
      </header>

      {state.workoutLogs.length === 0 ? (
        <GhisaEmptyState
          icon={<History className="w-7 h-7" />}
          title="Nessuna sessione registrata"
          description="Completa il tuo primo allenamento: potrai consultare ogni serie e modificare carichi, ripetizioni o note in qualsiasi momento."
          actionLabel={onStartWorkout ? "Vai alle schede" : undefined}
          onAction={onStartWorkout}
        />
      ) : (
        <>
          {/* Summary KPI strip */}
          <div className="grid grid-cols-2 gap-3">
            <div className="ghisa-card p-4">
              <div className="text-[14px] text-[var(--ghisa-text-muted)]">
                Volume cumulato
              </div>
              <div className="font-display text-[32px] leading-tight text-[var(--ghisa-text)] mt-0.5">
                {formatVolume(totalVolumeAll, unit)}
              </div>
            </div>
            <div className="ghisa-card p-4">
              <div className="text-[14px] text-[var(--ghisa-text-muted)]">
                Ultima sessione
              </div>
              <div className="font-display text-[32px] leading-tight text-[var(--ghisa-accent)] mt-0.5">
                {formatDateShortIt(state.workoutLogs[0].completedAt)}
              </div>
            </div>
          </div>

          {/* Session list */}
          <section aria-label="Elenco sessioni" className="space-y-3">
            {state.workoutLogs.map((w) => {
              const prCount = prCountByLogId.get(w.id) || 0;
              return (
                <button
                  key={w.id}
                  type="button"
                  onClick={() => {
                    setSelectedLogId(w.id);
                    setEditingRpeKey(null);
                  }}
                  className="ghisa-pressable ghisa-card w-full p-4 text-left space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-[14px] font-semibold text-[var(--ghisa-text-muted)] capitalize">
                        {formatDateShortIt(w.completedAt)} · {w.microcycleLabel}
                      </div>
                      <h2 className="font-display text-[28px] uppercase leading-tight text-[var(--ghisa-text)] truncate mt-0.5">
                        {w.sessionTitle}
                      </h2>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {prCount > 0 && (
                        <span className="px-2.5 py-1 rounded-full bg-[var(--ghisa-accent)] text-[var(--ghisa-on-accent)] text-[14px] font-bold flex items-center gap-1">
                          <Trophy className="w-3.5 h-3.5" aria-hidden="true" />
                          {prCount} PR
                        </span>
                      )}
                      <ChevronRight
                        className="w-5 h-5 text-[var(--ghisa-text-muted)]"
                        aria-hidden="true"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[14px] text-[var(--ghisa-text-muted)] tabular-nums">
                    <span className="text-[var(--ghisa-accent)] font-bold">
                      {formatVolume(w.totalTonnage, unit)}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-4 h-4" aria-hidden="true" />
                      {w.durationMinutes} min
                    </span>
                    <span>{w.completedSets} serie</span>
                  </div>
                </button>
              );
            })}
          </section>
        </>
      )}

      {/* Editable Session Detail Sheet */}
      <BottomSheet
        open={Boolean(selectedLog)}
        title={selectedLog?.sessionTitle || "Dettaglio sessione"}
        subtitle={
          selectedLog
            ? `${formatDateLongIt(selectedLog.completedAt)} · ${formatVolume(
                selectedLog.totalTonnage,
                unit
              )}`
            : undefined
        }
        onClose={() => {
          setSelectedLogId(null);
          setEditingRpeKey(null);
        }}
      >
        {selectedLog && (
          <div className="space-y-5">
            {/* Session stats & meta editors */}
            <div className="grid grid-cols-3 gap-2">
              <div className="p-3 rounded-[16px] bg-[var(--ghisa-bg)] border border-[var(--ghisa-border)]">
                <div className="text-[14px] text-[var(--ghisa-text-muted)]">
                  Volume
                </div>
                <div className="font-display text-[24px] leading-tight text-[var(--ghisa-accent)]">
                  {formatVolume(selectedLog.totalTonnage, unit)}
                </div>
              </div>
              <div className="p-3 rounded-[16px] bg-[var(--ghisa-bg)] border border-[var(--ghisa-border)]">
                <div className="text-[14px] text-[var(--ghisa-text-muted)]">
                  Serie
                </div>
                <div className="font-display text-[24px] leading-tight">
                  {selectedLog.completedSets}
                </div>
              </div>
              <div className="p-3 rounded-[16px] bg-[var(--ghisa-bg)] border border-[var(--ghisa-border)]">
                <div className="text-[14px] text-[var(--ghisa-text-muted)]">
                  Durata
                </div>
                <div className="font-display text-[24px] leading-tight">
                  {selectedLog.durationMinutes}m
                </div>
              </div>
            </div>

            {/* Editable difficulty & notes */}
            <div className="space-y-3">
              <div className="space-y-1.5">
                <div className="text-[14px] font-semibold text-[var(--ghisa-text-muted)]">
                  Difficoltà percepita
                </div>
                <div className="grid grid-cols-5 gap-2">
                  {[1, 2, 3, 4, 5].map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() =>
                        updateWorkoutLog(selectedLog.id, (prev) => ({
                          ...prev,
                          difficulty: d,
                        }))
                      }
                      className={`ghisa-pressable min-h-[48px] rounded-[14px] font-display text-[22px] ${
                        selectedLog.difficulty === d
                          ? "bg-[var(--ghisa-accent)] text-[var(--ghisa-on-accent)]"
                          : "bg-[var(--ghisa-bg)] border border-[var(--ghisa-border-strong)] text-[var(--ghisa-text)]"
                      }`}
                    >
                      {d}
                    </button>
                  ))}
                </div>
              </div>

              <textarea
                rows={2}
                placeholder="Note sessione..."
                aria-label="Note sessione"
                value={selectedLog.notes || ""}
                onChange={(e) =>
                  updateWorkoutLog(selectedLog.id, (prev) => ({
                    ...prev,
                    notes: e.target.value,
                  }))
                }
                className="w-full p-3.5 rounded-[16px] bg-[var(--ghisa-bg)] border border-[var(--ghisa-border-strong)] text-[var(--ghisa-text)] outline-none resize-none"
              />
            </div>

            {/* Editable Exercises & Sets */}
            <div className="space-y-4">
              {selectedLog.exercises.map((ex) => {
                const { headline } = splitExerciseTitle(ex.exerciseName);
                return (
                  <div
                    key={ex.programExerciseId}
                    className="p-4 rounded-[20px] bg-[var(--ghisa-bg)] border border-[var(--ghisa-border)] space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-[14px] text-[var(--ghisa-text-muted)]">
                          {ex.targetMuscle}
                        </div>
                        <h3 className="font-display text-[24px] uppercase leading-tight text-[var(--ghisa-text)]">
                          {headline}
                        </h3>
                      </div>
                      <button
                        type="button"
                        onClick={() => addLogSet(selectedLog.id, ex.programExerciseId)}
                        aria-label={`Aggiungi serie a ${headline}`}
                        className="ghisa-pressable min-h-[48px] px-3 rounded-[14px] bg-[var(--ghisa-surface)] border border-[var(--ghisa-border-strong)] text-[14px] font-semibold text-[var(--ghisa-accent)] flex items-center gap-1 shrink-0"
                      >
                        <Plus className="w-4 h-4" aria-hidden="true" />
                        Serie
                      </button>
                    </div>

                    <div className="space-y-2.5">
                      {ex.sets.map((st) => {
                        const rpeKey = `${ex.programExerciseId}-${st.setNumber}`;
                        const dispW = toDisplayWeight(st.weight, unit);
                        return (
                          <div key={st.setNumber} className="space-y-2">
                            <div className="p-3 rounded-[16px] bg-[var(--ghisa-surface)] border border-[var(--ghisa-border)] space-y-2.5">
                              {/* Row 1: Set number + warmup + completed + delete */}
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2">
                                  <span className="font-display text-[20px] text-[var(--ghisa-accent)]">
                                    S{st.setNumber}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      patchLogSet(
                                        selectedLog.id,
                                        ex.programExerciseId,
                                        st.setNumber,
                                        { isWarmup: !st.isWarmup }
                                      )
                                    }
                                    className={`ghisa-pressable min-h-[36px] px-2.5 rounded-full text-[14px] font-semibold flex items-center gap-1 ${
                                      st.isWarmup
                                        ? "bg-[var(--ghisa-accent)] text-[var(--ghisa-on-accent)]"
                                        : "bg-[var(--ghisa-border)] text-[var(--ghisa-text-muted)]"
                                    }`}
                                  >
                                    <Flame className="w-3.5 h-3.5" aria-hidden="true" />
                                    Risc.
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setEditingRpeKey(
                                        editingRpeKey === rpeKey ? null : rpeKey
                                      )
                                    }
                                    className="ghisa-pressable min-h-[36px] px-2.5 rounded-full bg-[var(--ghisa-border)] text-[14px] font-semibold text-[var(--ghisa-text)] tabular-nums"
                                  >
                                    RPE {st.rpe ? formatItalianNumber(st.rpe, 1) : "–"}
                                  </button>
                                </div>

                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    aria-label={`Segna serie ${st.setNumber} completata`}
                                    onClick={() =>
                                      patchLogSet(
                                        selectedLog.id,
                                        ex.programExerciseId,
                                        st.setNumber,
                                        { completed: !st.completed }
                                      )
                                    }
                                    className={`ghisa-pressable w-12 h-12 rounded-[14px] flex items-center justify-center ${
                                      st.completed
                                        ? "bg-[var(--ghisa-accent)] text-[var(--ghisa-on-accent)]"
                                        : "bg-[var(--ghisa-border)] text-[var(--ghisa-text-muted)]"
                                    }`}
                                  >
                                    <Check className="w-5 h-5 stroke-[2.8]" aria-hidden="true" />
                                  </button>
                                  {ex.sets.length > 1 && (
                                    <button
                                      type="button"
                                      aria-label={`Elimina serie ${st.setNumber}`}
                                      onClick={() =>
                                        removeLogSet(
                                          selectedLog.id,
                                          ex.programExerciseId,
                                          st.setNumber
                                        )
                                      }
                                      className="ghisa-pressable w-12 h-12 rounded-[14px] bg-[var(--ghisa-border)] text-[var(--ghisa-danger)] flex items-center justify-center"
                                    >
                                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                                    </button>
                                  )}
                                </div>
                              </div>

                              {/* Row 2: Weight & Reps steppers */}
                              <div className="grid grid-cols-2 gap-2">
                                <div className="flex items-center justify-between bg-[var(--ghisa-bg)] border border-[var(--ghisa-border-strong)] rounded-[14px] p-1">
                                  <button
                                    type="button"
                                    aria-label="Riduci peso"
                                    onClick={() =>
                                      patchLogSet(
                                        selectedLog.id,
                                        ex.programExerciseId,
                                        st.setNumber,
                                        {
                                          weight: fromDisplayWeight(
                                            Math.max(0, dispW - displayStep),
                                            unit
                                          ),
                                        }
                                      )
                                    }
                                    className="ghisa-pressable w-11 h-11 rounded-[10px] bg-[var(--ghisa-border)] flex items-center justify-center shrink-0"
                                  >
                                    <Minus className="w-4 h-4" aria-hidden="true" />
                                  </button>
                                  <div className="text-center leading-none px-1">
                                    <div className="font-display text-[22px] tabular-nums">
                                      {formatWeightValue(st.weight, unit)}
                                    </div>
                                    <div className="text-[14px] text-[var(--ghisa-text-muted)] uppercase">
                                      {unit}
                                    </div>
                                  </div>
                                  <button
                                    type="button"
                                    aria-label="Aumenta peso"
                                    onClick={() =>
                                      patchLogSet(
                                        selectedLog.id,
                                        ex.programExerciseId,
                                        st.setNumber,
                                        {
                                          weight: fromDisplayWeight(
                                            dispW + displayStep,
                                            unit
                                          ),
                                        }
                                      )
                                    }
                                    className="ghisa-pressable w-11 h-11 rounded-[10px] bg-[var(--ghisa-border)] flex items-center justify-center shrink-0"
                                  >
                                    <Plus className="w-4 h-4" aria-hidden="true" />
                                  </button>
                                </div>

                                <div className="flex items-center justify-between bg-[var(--ghisa-bg)] border border-[var(--ghisa-border-strong)] rounded-[14px] p-1">
                                  <button
                                    type="button"
                                    aria-label="Riduci ripetizioni"
                                    onClick={() =>
                                      patchLogSet(
                                        selectedLog.id,
                                        ex.programExerciseId,
                                        st.setNumber,
                                        { reps: Math.max(0, st.reps - 1) }
                                      )
                                    }
                                    className="ghisa-pressable w-11 h-11 rounded-[10px] bg-[var(--ghisa-border)] flex items-center justify-center shrink-0"
                                  >
                                    <Minus className="w-4 h-4" aria-hidden="true" />
                                  </button>
                                  <div className="text-center leading-none px-1">
                                    <div className="font-display text-[22px] tabular-nums">
                                      {st.reps}
                                    </div>
                                    <div className="text-[14px] text-[var(--ghisa-text-muted)]">
                                      rip
                                    </div>
                                  </div>
                                  <button
                                    type="button"
                                    aria-label="Aumenta ripetizioni"
                                    onClick={() =>
                                      patchLogSet(
                                        selectedLog.id,
                                        ex.programExerciseId,
                                        st.setNumber,
                                        { reps: st.reps + 1 }
                                      )
                                    }
                                    className="ghisa-pressable w-11 h-11 rounded-[10px] bg-[var(--ghisa-border)] flex items-center justify-center shrink-0"
                                  >
                                    <Plus className="w-4 h-4" aria-hidden="true" />
                                  </button>
                                </div>
                              </div>

                              {st.e1rm && !st.isWarmup && (
                                <div className="text-[14px] text-[var(--ghisa-text-muted)] tabular-nums">
                                  1RM stimato:{" "}
                                  <strong className="text-[var(--ghisa-text)]">
                                    {formatWeightWithUnit(st.e1rm, unit)}
                                  </strong>
                                </div>
                              )}
                            </div>

                            {editingRpeKey === rpeKey && (
                              <div className="grid grid-cols-4 gap-1.5 p-2 rounded-[14px] bg-[var(--ghisa-surface)] border border-[var(--ghisa-border-strong)]">
                                {RPE_OPTIONS.map((r) => (
                                  <button
                                    key={r}
                                    type="button"
                                    onClick={() => {
                                      patchLogSet(
                                        selectedLog.id,
                                        ex.programExerciseId,
                                        st.setNumber,
                                        { rpe: r }
                                      );
                                      setEditingRpeKey(null);
                                    }}
                                    className={`ghisa-pressable min-h-[44px] rounded-[10px] font-display text-[20px] ${
                                      st.rpe === r
                                        ? "bg-[var(--ghisa-accent)] text-[var(--ghisa-on-accent)]"
                                        : "bg-[var(--ghisa-bg)] text-[var(--ghisa-text)]"
                                    }`}
                                  >
                                    {formatItalianNumber(r, 1)}
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Delete session */}
            <div className="pt-2 border-t border-[var(--ghisa-border)]">
              <GhisaButton
                variant="danger"
                size="md"
                fullWidth
                onClick={() => {
                  if (
                    window.confirm(
                      `Eliminare definitivamente "${selectedLog.sessionTitle}" dallo storico?`
                    )
                  ) {
                    deleteWorkoutLog(selectedLog.id);
                    setSelectedLogId(null);
                  }
                }}
              >
                <Trash2 className="w-5 h-5" aria-hidden="true" />
                Elimina sessione
              </GhisaButton>
            </div>
          </div>
        )}
      </BottomSheet>
    </div>
  );
}
