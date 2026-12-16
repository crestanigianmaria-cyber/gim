"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  ArrowLeftRight,
  Check,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Info,
  Minus,
  Plus,
  Trash2,
  Trophy,
  X,
} from "lucide-react";
import { groupExercisesByJumpSet, parseRestSeconds } from "@/lib/rpe";
import { useAppStore } from "@/lib/store";
import { ExerciseLibraryModal } from "@/components/ExerciseLibraryModal";
import { RestTimerBar } from "@/components/RestTimerBar";
import type { ProgramExercise, WorkoutLog } from "@/types/app";

const RPE_OPTIONS = [7, 7.5, 8, 8.5, 9, 9.5, 10];

export function WorkoutPlayer({ onExit }: { onExit: () => void }) {
  const {
    state,
    updateDraftSet,
    addDraftSet,
    removeDraftSet,
    updateDraftExerciseNote,
    swapDraftExercise,
    cancelDraft,
    completeWorkout,
  } = useAppStore();

  const draft = state.activeDraft;
  const [elapsedMin, setElapsedMin] = useState(0);
  const [expandedNotes, setExpandedNotes] = useState<Record<string, boolean>>({});
  const [swapTargetId, setSwapTargetId] = useState<string | null>(null);
  const [rpePicker, setRpePicker] = useState<{
    exId: string;
    setNumber: number;
  } | null>(null);
  const [showFinishModal, setShowFinishModal] = useState(false);
  const [difficulty, setDifficulty] = useState(3);
  const [outcome, setOutcome] = useState<WorkoutLog["outcome"]>("In linea");
  const [sessionNotes, setSessionNotes] = useState("");
  const [completedSummary, setCompletedSummary] = useState<WorkoutLog | null>(
    null
  );

  // Rest timer state
  const [timerLeft, setTimerLeft] = useState(0);
  const [timerTotal, setTimerTotal] = useState(120);
  const [timerRunning, setTimerRunning] = useState(false);
  const [timerLabel, setTimerLabel] = useState<string | undefined>(undefined);

  useEffect(() => {
    if (!draft) return;
    const updateElapsed = () => {
      const start = Date.parse(draft.startedAt) || Date.now();
      setElapsedMin(Math.max(0, Math.floor((Date.now() - start) / 60000)));
    };
    updateElapsed();
    const id = setInterval(updateElapsed, 15000);
    return () => clearInterval(id);
  }, [draft]);

  useEffect(() => {
    if (!timerRunning || timerLeft <= 0) return;
    const id = setInterval(() => {
      setTimerLeft((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [timerRunning, timerLeft]);

  const startTimer = (seconds: number, label?: string) => {
    setTimerTotal(seconds);
    setTimerLeft(seconds);
    setTimerLabel(label);
    setTimerRunning(true);
  };

  // Lookup program metadata + library fallback
  const programSession = useMemo(() => {
    if (!draft) return null;
    const mc = state.microcycles.find((m) => m.id === draft.microcycleId);
    return mc?.sessions.find((s) => s.id === draft.sessionId) || null;
  }, [draft, state.microcycles]);

  const programExById = useMemo(() => {
    const map = new Map<string, ProgramExercise>();
    for (const pe of programSession?.exercises || []) {
      map.set(pe.id, pe);
    }
    return map;
  }, [programSession]);

  const libraryById = useMemo(
    () => new Map(state.exercises.map((e) => [e.id, e])),
    [state.exercises]
  );

  // Previous best / last workout per exerciseId
  const prevByExercise = useMemo(() => {
    const last = new Map<
      string,
      { text: string; bestE1rm: number }
    >();
    for (const w of state.workoutLogs) {
      for (const ex of w.exercises) {
        const doneSets = ex.sets.filter((s) => s.completed);
        if (doneSets.length === 0) continue;
        const maxE1rm = Math.max(...doneSets.map((s) => s.e1rm || 0));
        if (!last.has(ex.exerciseId)) {
          const first = doneSets[0];
          last.set(ex.exerciseId, {
            text: `${first.weight} kg × ${first.reps}${
              first.rpe ? ` @ ${first.rpe}` : ""
            }`,
            bestE1rm: maxE1rm,
          });
        } else {
          const cur = last.get(ex.exerciseId)!;
          if (maxE1rm > cur.bestE1rm) cur.bestE1rm = maxE1rm;
        }
      }
    }
    return last;
  }, [state.workoutLogs]);

  if (completedSummary) {
    return (
      <div className="space-y-4 pt-2">
        <div className="card-surface p-6 text-center space-y-3">
          <div className="w-14 h-14 mx-auto rounded-full bg-[#34C759]/15 text-[#34C759] flex items-center justify-center">
            <Trophy className="w-7 h-7" />
          </div>
          <h2 className="text-xl font-bold">Sessione Completata!</h2>
          <p className="text-sm text-[var(--text-secondary)]">
            {completedSummary.microcycleLabel} · {completedSummary.sessionTitle}
          </p>

          <div className="grid grid-cols-3 gap-2 pt-2">
            <div className="card-elevated p-3">
              <div className="text-xs text-[var(--text-secondary)]">Durata</div>
              <div className="text-lg font-bold tabular-nums">
                {completedSummary.durationMinutes} min
              </div>
            </div>
            <div className="card-elevated p-3">
              <div className="text-xs text-[var(--text-secondary)]">Serie</div>
              <div className="text-lg font-bold tabular-nums">
                {completedSummary.completedSets}
              </div>
            </div>
            <div className="card-elevated p-3">
              <div className="text-xs text-[var(--text-secondary)]">
                Tonnellaggio
              </div>
              <div className="text-lg font-bold tabular-nums">
                {completedSummary.totalTonnage} kg
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setCompletedSummary(null);
              onExit();
            }}
            className="w-full py-3.5 rounded-2xl bg-[#007AFF] text-white font-semibold text-sm mt-2"
          >
            Torna alla Scheda
          </button>
        </div>
      </div>
    );
  }

  if (!draft) return null;

  const totalSets = draft.exercises.reduce((a, e) => a + e.sets.length, 0);
  const doneSets = draft.exercises.reduce(
    (a, e) => a + e.sets.filter((s) => s.completed).length,
    0
  );

  // Group draft exercises using program jump set metadata
  const enriched = draft.exercises.map((ex, idx) => {
    const pe = programExById.get(ex.programExerciseId);
    return {
      ...ex,
      jumpSetGroup: pe?.jumpSetGroup || String.fromCharCode(65 + Math.floor(idx / 2)),
      jumpSetOrder: (pe?.jumpSetOrder || ((idx % 2) + 1)) as 1 | 2,
      repRange: pe?.repRange || "8-12",
      rest: pe?.rest || "1,5-3 minuti",
      videoUrl: pe?.videoUrl || libraryById.get(ex.exerciseId)?.videoUrl,
      ptNotes: pe?.notes || libraryById.get(ex.exerciseId)?.notes,
    };
  });

  const groups = groupExercisesByJumpSet(enriched);

  const handleFinishSave = () => {
    const log = completeWorkout({
      difficulty,
      outcome,
      notes: sessionNotes.trim() || undefined,
    });
    setShowFinishModal(false);
    if (log) setCompletedSummary(log);
  };

  return (
    <div className="space-y-3.5 pb-6">
      {/* Top Player Header */}
      <div className="sticky top-0 z-20 -mx-4 px-4 py-3 glass-bar border-t-0 border-b border-[var(--border-subtle)] space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#5E5CE6]">
              {draft.microcycleLabel} · {elapsedMin} min
            </div>
            <h1 className="text-lg font-bold leading-tight">
              {draft.sessionTitle}{" "}
              <span className="text-xs font-semibold text-[var(--text-secondary)] tabular-nums">
                ({doneSets}/{totalSets} serie)
              </span>
            </h1>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                if (
                  window.confirm(
                    "Vuoi annullare l'allenamento in corso senza salvare?"
                  )
                ) {
                  cancelDraft();
                  onExit();
                }
              }}
              className="p-2 rounded-xl bg-[var(--bg-subtle)] text-[var(--text-secondary)]"
              aria-label="Annulla allenamento"
            >
              <X className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setShowFinishModal(true)}
              className="px-3.5 py-2 rounded-xl bg-[#34C759] text-white text-xs font-bold shadow-xs active:scale-95 transition"
            >
              Termina
            </button>
          </div>
        </div>

        <RestTimerBar
          secondsLeft={timerLeft}
          totalSeconds={timerTotal}
          isRunning={timerRunning}
          label={timerLabel}
          onAddSeconds={(delta) =>
            setTimerLeft((s) => Math.max(0, s + delta))
          }
          onTogglePause={() => setTimerRunning((r) => !r)}
          onStop={() => {
            setTimerRunning(false);
            setTimerLeft(0);
          }}
          onStartPreset={(sec) => startTimer(sec, "Recupero manuale")}
        />
      </div>

      {/* Jump Set Groups */}
      <div className="space-y-4">
        {groups.map((grp) => (
          <div
            key={grp.group}
            className="relative pl-3 border-l-[3px] border-[#5E5CE6]/60 space-y-2.5"
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#5E5CE6] bg-[#5E5CE6]/10 px-2.5 py-0.5 rounded-full">
                Jump Set {grp.group} · Coppia 1 ↔ 2
              </span>
            </div>

            {grp.items.map((ex) => {
              const prev = prevByExercise.get(ex.exerciseId);
              const showNotes = Boolean(expandedNotes[ex.programExerciseId]);
              return (
                <div
                  key={ex.programExerciseId}
                  className="card-surface p-3.5 space-y-3"
                >
                  {/* Exercise Header */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 flex-wrap mb-1">
                        <span className="w-5 h-5 rounded-full bg-[#5E5CE6] text-white text-[11px] font-bold inline-flex items-center justify-center">
                          {ex.jumpSetOrder}
                        </span>
                        <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[var(--bg-subtle)] text-[var(--text-secondary)]">
                          {ex.targetMuscle}
                        </span>
                        <span className="text-[11px] font-semibold text-[#007AFF]">
                          {ex.repRange} rep · Rec. {ex.rest}
                        </span>
                      </div>
                      <h3 className="text-sm font-bold leading-snug">
                        {ex.exerciseName}
                      </h3>
                      {prev && (
                        <div className="text-[11px] text-[var(--text-tertiary)] mt-0.5 tabular-nums">
                          Ultima volta: {prev.text} (Best e1RM: {prev.bestE1rm} kg)
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      {ex.videoUrl && (
                        <a
                          href={ex.videoUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="p-2 rounded-xl bg-[#FA114F]/12 text-[#FA114F]"
                          title="Video esecuzione"
                        >
                          <ExternalLink className="w-4 h-4" />
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => setSwapTargetId(ex.programExerciseId)}
                        className="p-2 rounded-xl bg-[var(--bg-subtle)] text-[var(--text-secondary)]"
                        title="Cambia esercizio"
                      >
                        <ArrowLeftRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* PT Technical Notes */}
                  {ex.ptNotes && (
                    <div>
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedNotes((prevN) => ({
                            ...prevN,
                            [ex.programExerciseId]: !showNotes,
                          }))
                        }
                        className="text-xs font-semibold text-[var(--text-secondary)] flex items-center gap-1"
                      >
                        <Info className="w-3.5 h-3.5 text-[#007AFF]" />
                        Cue tecnici PT
                        {showNotes ? (
                          <ChevronUp className="w-3.5 h-3.5" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5" />
                        )}
                      </button>
                      {showNotes && (
                        <p className="mt-1.5 text-xs text-[var(--text-secondary)] bg-[var(--bg-elevated)] p-2.5 rounded-xl whitespace-pre-line leading-relaxed">
                          {ex.ptNotes}
                        </p>
                      )}
                    </div>
                  )}

                  {/* Sets Table */}
                  <div className="space-y-2">
                    <div className="grid grid-cols-[28px_1fr_72px_58px_38px] gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[var(--text-tertiary)] px-1">
                      <span>#</span>
                      <span>Carico (kg)</span>
                      <span className="text-center">Rip.</span>
                      <span className="text-center">RPE</span>
                      <span className="text-center">OK</span>
                    </div>

                    {ex.sets.map((st) => {
                      const isPr =
                        st.completed &&
                        st.e1rm &&
                        prev?.bestE1rm &&
                        st.e1rm > prev.bestE1rm;

                      return (
                        <div key={st.setNumber} className="space-y-1">
                          <div
                            className={`grid grid-cols-[28px_1fr_72px_58px_38px] gap-1.5 items-center p-1.5 rounded-2xl transition ${
                              st.completed
                                ? "bg-[#34C759]/12 border border-[#34C759]/30"
                                : "bg-[var(--bg-elevated)]"
                            }`}
                          >
                            <span className="text-xs font-bold text-center text-[var(--text-secondary)] tabular-nums">
                              {st.setNumber}
                            </span>

                            {/* Weight with steppers */}
                            <div className="flex items-center bg-[var(--bg-card)] rounded-xl border border-[var(--border-subtle)] overflow-hidden">
                              <button
                                type="button"
                                onClick={() =>
                                  updateDraftSet(ex.programExerciseId, st.setNumber, {
                                    weight: Math.max(0, (st.weight || 0) - 2.5),
                                  })
                                }
                                className="px-2 py-2 text-[var(--text-secondary)] active:bg-[var(--bg-subtle)]"
                                aria-label="Diminuisci 2.5 kg"
                              >
                                <Minus className="w-3 h-3" />
                              </button>
                              <input
                                type="number"
                                step="0.5"
                                inputMode="decimal"
                                value={st.weight || ""}
                                placeholder="0"
                                onChange={(e) =>
                                  updateDraftSet(ex.programExerciseId, st.setNumber, {
                                    weight: Number(e.target.value) || 0,
                                  })
                                }
                                className="w-full text-center text-sm font-bold tabular-nums bg-transparent outline-none py-1.5"
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  updateDraftSet(ex.programExerciseId, st.setNumber, {
                                    weight: (st.weight || 0) + 2.5,
                                  })
                                }
                                className="px-2 py-2 text-[var(--text-secondary)] active:bg-[var(--bg-subtle)]"
                                aria-label="Aumenta 2.5 kg"
                              >
                                <Plus className="w-3 h-3" />
                              </button>
                            </div>

                            {/* Reps */}
                            <input
                              type="number"
                              inputMode="numeric"
                              value={st.reps || ""}
                              placeholder="8"
                              onChange={(e) =>
                                updateDraftSet(ex.programExerciseId, st.setNumber, {
                                  reps: Number(e.target.value) || 0,
                                })
                              }
                              className="w-full text-center text-sm font-bold tabular-nums bg-[var(--bg-card)] border border-[var(--border-subtle)] rounded-xl py-1.5 outline-none"
                            />

                            {/* RPE */}
                            <button
                              type="button"
                              onClick={() =>
                                setRpePicker(
                                  rpePicker?.exId === ex.programExerciseId &&
                                    rpePicker?.setNumber === st.setNumber
                                    ? null
                                    : {
                                        exId: ex.programExerciseId,
                                        setNumber: st.setNumber,
                                      }
                                )
                              }
                              className="w-full py-1.5 rounded-xl bg-[var(--bg-card)] border border-[var(--border-subtle)] text-xs font-bold tabular-nums text-center"
                            >
                              {st.rpe ?? "8.5"}
                            </button>

                            {/* Complete check */}
                            <button
                              type="button"
                              onClick={() => {
                                const nextDone = !st.completed;
                                updateDraftSet(ex.programExerciseId, st.setNumber, {
                                  completed: nextDone,
                                });
                                if (nextDone) {
                                  startTimer(
                                    parseRestSeconds(ex.rest),
                                    `Recupero · ${ex.exerciseName.split("-")[0].trim()}`
                                  );
                                }
                              }}
                              aria-label="Segna serie completata"
                              className={`w-9 h-9 rounded-full flex items-center justify-center mx-auto transition active:scale-90 ${
                                st.completed
                                  ? "bg-[#34C759] text-white"
                                  : "bg-[var(--bg-card)] border border-[var(--border-subtle)] text-[var(--text-tertiary)]"
                              }`}
                            >
                              <Check className="w-4 h-4 stroke-[2.8]" />
                            </button>
                          </div>

                          {/* Live e1RM / PR pill */}
                          {(st.e1rm || isPr) && (
                            <div className="flex items-center justify-between px-2 text-[11px]">
                              <span className="text-[var(--text-tertiary)] tabular-nums">
                                e1RM stimato:{" "}
                                <strong className="text-[var(--text-secondary)]">
                                  {st.e1rm} kg
                                </strong>
                              </span>
                              {isPr && (
                                <span className="font-bold text-[#FF9F0A] flex items-center gap-0.5">
                                  <Trophy className="w-3 h-3" /> Nuovo PR!
                                </span>
                              )}
                            </div>
                          )}

                          {/* RPE inline pill picker */}
                          {rpePicker?.exId === ex.programExerciseId &&
                            rpePicker?.setNumber === st.setNumber && (
                              <div className="flex items-center gap-1 flex-wrap px-2 py-1.5 rounded-xl bg-[var(--bg-subtle)]">
                                <span className="text-[11px] font-semibold text-[var(--text-secondary)] mr-1">
                                  RPE:
                                </span>
                                {RPE_OPTIONS.map((r) => (
                                  <button
                                    key={r}
                                    type="button"
                                    onClick={() => {
                                      updateDraftSet(
                                        ex.programExerciseId,
                                        st.setNumber,
                                        { rpe: r }
                                      );
                                      setRpePicker(null);
                                    }}
                                    className={`px-2 py-1 rounded-lg text-xs font-bold tabular-nums ${
                                      st.rpe === r
                                        ? "bg-[#007AFF] text-white"
                                        : "bg-[var(--bg-card)] text-[var(--text-primary)]"
                                    }`}
                                  >
                                    {r}
                                  </button>
                                ))}
                              </div>
                            )}
                        </div>
                      );
                    })}
                  </div>

                  {/* Add / Remove set + Quick exercise note */}
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => addDraftSet(ex.programExerciseId)}
                        className="text-xs font-semibold text-[#007AFF] flex items-center gap-1 px-2 py-1 rounded-lg bg-[#007AFF]/10"
                      >
                        <Plus className="w-3.5 h-3.5" /> Serie
                      </button>
                      {ex.sets.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            removeDraftSet(
                              ex.programExerciseId,
                              ex.sets[ex.sets.length - 1].setNumber
                            )
                          }
                          className="text-xs font-semibold text-[var(--text-tertiary)] flex items-center gap-1 px-2 py-1 rounded-lg bg-[var(--bg-subtle)]"
                        >
                          <Trash2 className="w-3 h-3" /> Togli
                        </button>
                      )}
                    </div>

                    <input
                      type="text"
                      placeholder="Nota veloce..."
                      value={ex.note || ""}
                      onChange={(e) =>
                        updateDraftExerciseNote(
                          ex.programExerciseId,
                          e.target.value
                        )
                      }
                      className="text-xs bg-[var(--bg-subtle)] rounded-lg px-2.5 py-1 outline-none w-36 text-right"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        ))}
      </div>

      {/* Swap Exercise Modal */}
      <ExerciseLibraryModal
        open={Boolean(swapTargetId)}
        title="Sostituisci Esercizio"
        onClose={() => setSwapTargetId(null)}
        onSelect={(newEx) => {
          if (swapTargetId) swapDraftExercise(swapTargetId, newEx);
          setSwapTargetId(null);
        }}
      />

      {/* Finish Workout Modal */}
      {showFinishModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-4">
          <div className="w-full max-w-md card-surface p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold">Chiudi Sessione</h3>
              <button
                type="button"
                onClick={() => setShowFinishModal(false)}
                className="p-1.5 rounded-full bg-[var(--bg-subtle)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="text-xs text-[var(--text-secondary)]">
              Hai completato <strong>{doneSets}</strong> serie su {totalSets} in{" "}
              <strong>{elapsedMin} minuti</strong>.
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                Difficoltà percepita (1 facile – 5 durissima)
              </label>
              <div className="grid grid-cols-5 gap-1.5">
                {[1, 2, 3, 4, 5].map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setDifficulty(d)}
                    className={`py-2 rounded-xl text-sm font-bold ${
                      difficulty === d
                        ? "bg-[#5E5CE6] text-white"
                        : "bg-[var(--bg-subtle)] text-[var(--text-primary)]"
                    }`}
                  >
                    {d}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                Risultato rispetto alle attese
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  ["Sopra le attese", "In linea", "Più dura del previsto"] as const
                ).map((o) => (
                  <button
                    key={o}
                    type="button"
                    onClick={() => setOutcome(o)}
                    className={`py-2 px-1.5 rounded-xl text-[11px] font-semibold leading-tight ${
                      outcome === o
                        ? "bg-[#007AFF] text-white"
                        : "bg-[var(--bg-subtle)] text-[var(--text-primary)]"
                    }`}
                  >
                    {o}
                  </button>
                ))}
              </div>
            </div>

            <textarea
              rows={2}
              placeholder="Note sessione (opzionale)..."
              value={sessionNotes}
              onChange={(e) => setSessionNotes(e.target.value)}
              className="w-full p-3 rounded-xl bg-[var(--bg-subtle)] text-sm outline-none resize-none"
            />

            <button
              type="button"
              onClick={handleFinishSave}
              className="w-full py-3.5 rounded-2xl bg-[#34C759] text-white font-bold text-sm"
            >
              Salva Allenamento
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
