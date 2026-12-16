"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowLeftRight,
  Check,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Info,
  Minus,
  Plus,
  Trash2,
  Trophy,
} from "lucide-react";
import { parseRestSeconds } from "@/lib/rpe";
import { useAppStore } from "@/lib/store";
import { BottomSheet } from "@/components/BottomSheet";
import { ExerciseLibraryModal } from "@/components/ExerciseLibraryModal";
import { RestTimerBar } from "@/components/RestTimerBar";
import type { ProgramExercise, WorkoutLog } from "@/types/app";

const RPE_OPTIONS = [7, 7.5, 8, 8.5, 9, 9.5, 10];

export function WorkoutPlayer({ onMinimize }: { onMinimize: () => void }) {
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
  const [activeIndex, setActiveIndex] = useState(0);
  const [elapsedMin, setElapsedMin] = useState(0);
  const [showInfoSheet, setShowInfoSheet] = useState(false);
  const [showSwapModal, setShowSwapModal] = useState(false);
  const [showFinishSheet, setShowFinishSheet] = useState(false);
  const [rpeTargetSet, setRpeTargetSet] = useState<number | null>(null);

  const [difficulty, setDifficulty] = useState(3);
  const [outcome, setOutcome] = useState<WorkoutLog["outcome"]>("In linea");
  const [sessionNotes, setSessionNotes] = useState("");

  // Wall-clock rest timer (accurate even if iPhone screen locks)
  const [timerEndsAt, setTimerEndsAt] = useState<number | null>(null);
  const [timerTotalSec, setTimerTotalSec] = useState(120);

  const startTimer = useCallback((seconds: number) => {
    setTimerTotalSec(seconds);
    setTimerEndsAt(Date.now() + seconds * 1000);
  }, []);

  const stopTimer = useCallback(() => {
    setTimerEndsAt(null);
  }, []);

  const adjustTimer = useCallback((delta: number) => {
    setTimerEndsAt((prev) => {
      if (!prev) return null;
      const next = prev + delta * 1000;
      if (next <= Date.now()) return null;
      return next;
    });
  }, []);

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

  const prevByExercise = useMemo(() => {
    const last = new Map<string, { text: string; bestE1rm: number }>();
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

  if (!draft) return null;

  const enriched = draft.exercises.map((ex, idx) => {
    const pe = programExById.get(ex.programExerciseId);
    return {
      ...ex,
      index: idx,
      jumpSetGroup:
        pe?.jumpSetGroup || String.fromCharCode(65 + Math.floor(idx / 2)),
      jumpSetOrder: (pe?.jumpSetOrder || ((idx % 2) + 1)) as 1 | 2,
      repRange: pe?.repRange || "8-12",
      rest: pe?.rest || "1,5-3 minuti",
      videoUrl: pe?.videoUrl || libraryById.get(ex.exerciseId)?.videoUrl,
      ptNotes: pe?.notes || libraryById.get(ex.exerciseId)?.notes,
    };
  });

  const safeIdx = Math.min(activeIndex, Math.max(0, enriched.length - 1));
  const current = enriched[safeIdx];
  const partner = enriched.find(
    (e) =>
      e.jumpSetGroup === current.jumpSetGroup &&
      e.index !== current.index
  );

  const totalSets = enriched.reduce((a, e) => a + e.sets.length, 0);
  const doneSets = enriched.reduce(
    (a, e) => a + e.sets.filter((s) => s.completed).length,
    0
  );
  const sessionProgressPct = totalSets > 0 ? (doneSets / totalSets) * 100 : 0;

  const nextUncompletedSet = current.sets.find((s) => !s.completed);
  const prevRecord = prevByExercise.get(current.exerciseId);
  const currentBestE1rm = Math.max(
    0,
    ...current.sets.filter((s) => s.e1rm).map((s) => s.e1rm || 0)
  );
  const isNewPr = Boolean(
    currentBestE1rm > 0 &&
      prevRecord?.bestE1rm &&
      currentBestE1rm > prevRecord.bestE1rm &&
      current.sets.some((s) => s.completed)
  );

  const restDefaultSec = parseRestSeconds(current.rest);
  const restLabelShort =
    restDefaultSec === 180 ? "3:00" : restDefaultSec === 90 ? "1:30" : "2:00";

  const handlePrimaryAction = () => {
    if (nextUncompletedSet) {
      updateDraftSet(current.programExerciseId, nextUncompletedSet.setNumber, {
        completed: true,
      });
      startTimer(restDefaultSec);
      return;
    }

    // Current exercise done -> jump to partner if partner still has uncompleted sets
    if (partner && partner.sets.some((s) => !s.completed)) {
      setActiveIndex(partner.index);
      setRpeTargetSet(null);
      return;
    }

    // Otherwise advance to next uncompleted exercise, or finish
    const nextPending = enriched.find(
      (e, idx) => idx > safeIdx && e.sets.some((s) => !s.completed)
    );
    if (nextPending) {
      setActiveIndex(nextPending.index);
      setRpeTargetSet(null);
      return;
    }
    if (safeIdx < enriched.length - 1) {
      setActiveIndex(safeIdx + 1);
      setRpeTargetSet(null);
      return;
    }
    setShowFinishSheet(true);
  };

  let primaryBtnLabel = "Termina Sessione";
  let primaryBtnColor = "bg-[#34C759]";
  if (nextUncompletedSet) {
    primaryBtnLabel = `Completa Serie ${nextUncompletedSet.setNumber} · ${restLabelShort}`;
    primaryBtnColor = "bg-[var(--accent-primary)]";
  } else if (partner && partner.sets.some((s) => !s.completed)) {
    primaryBtnLabel = `Passa a ${partner.jumpSetGroup}${partner.jumpSetOrder} · ${partner.targetMuscle}`;
    primaryBtnColor = "bg-[#5E5CE6]";
  } else if (safeIdx < enriched.length - 1) {
    primaryBtnLabel = "Prossimo Esercizio";
    primaryBtnColor = "bg-[var(--accent-primary)]";
  }

  return (
    <div className="min-h-[calc(100vh-36px)] flex flex-col justify-between pb-24">
      <div className="space-y-4">
        {/* Minimal Top Header */}
        <header className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={onMinimize}
              className="flex items-center gap-0.5 text-sm font-medium text-[var(--accent-primary)] -ml-1 py-1 pr-2"
            >
              <ChevronLeft className="w-5 h-5" />
              Scheda
            </button>

            <div className="text-center">
              <div className="text-sm font-bold tracking-tight">
                {draft.sessionTitle}
              </div>
              <div className="text-[11px] text-[var(--text-tertiary)] tabular-nums">
                {elapsedMin} min · {doneSets}/{totalSets} serie
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowFinishSheet(true)}
              className="text-sm font-bold text-[#34C759] py-1 pl-2"
            >
              Fine
            </button>
          </div>

          {/* Segmented Exercise Progress Stepper */}
          <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${enriched.length}, minmax(0, 1fr))` }}>
            {enriched.map((ex) => {
              const exDone = ex.sets.every((s) => s.completed);
              const exPartial = ex.sets.some((s) => s.completed);
              const isCur = ex.index === safeIdx;
              return (
                <button
                  key={ex.programExerciseId}
                  type="button"
                  onClick={() => {
                    setActiveIndex(ex.index);
                    setRpeTargetSet(null);
                  }}
                  aria-label={`Vai a esercizio ${ex.index + 1}`}
                  className="py-1.5 flex items-center"
                >
                  <span
                    className={`block w-full h-1.5 rounded-full transition-all ${
                      exDone
                        ? "bg-[#34C759]"
                        : isCur
                        ? "bg-[var(--accent-primary)]"
                        : exPartial
                        ? "bg-[#5E5CE6]/60"
                        : "bg-[var(--bg-subtle)]"
                    }`}
                  />
                </button>
              );
            })}
          </div>
        </header>

        {/* Jump Set 1 <-> 2 Switcher (only when paired) */}
        {partner && (
          <div className="p-1 rounded-2xl bg-[var(--bg-subtle)] grid grid-cols-2 gap-1">
            {[current, partner]
              .sort((a, b) => a.jumpSetOrder - b.jumpSetOrder)
              .map((item) => {
                const active = item.index === safeIdx;
                const itemDone = item.sets.filter((s) => s.completed).length;
                return (
                  <button
                    key={item.programExerciseId}
                    type="button"
                    onClick={() => {
                      setActiveIndex(item.index);
                      setRpeTargetSet(null);
                    }}
                    className={`py-2 px-3 rounded-xl text-left transition flex items-center justify-between gap-2 ${
                      active
                        ? "bg-[var(--bg-card)] shadow-xs text-[var(--text-primary)]"
                        : "text-[var(--text-secondary)]"
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-[#5E5CE6]">
                        Jump Set {item.jumpSetGroup} · {item.jumpSetOrder}/2
                      </div>
                      <div className="text-xs font-semibold truncate">
                        {item.targetMuscle}
                      </div>
                    </div>
                    <span className="text-[11px] font-bold tabular-nums text-[var(--text-tertiary)] shrink-0">
                      {itemDone}/{item.sets.length}
                    </span>
                  </button>
                );
              })}
          </div>
        )}

        {/* Rest Timer */}
        <RestTimerBar
          endsAt={timerEndsAt}
          totalSeconds={timerTotalSec}
          onAdjustSeconds={adjustTimer}
          onStop={stopTimer}
          onStartPreset={startTimer}
        />

        {/* Focused Exercise Card */}
        <section className="card-surface p-5 space-y-5">
          {/* Exercise Title + Single Info Button */}
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 space-y-1">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-tertiary)]">
                Esercizio {safeIdx + 1} di {enriched.length} ·{" "}
                <span className="text-[#5E5CE6]">{current.targetMuscle}</span>
              </div>
              <h1 className="text-[19px] font-bold leading-snug tracking-tight">
                {current.exerciseName}
              </h1>
              <div className="text-xs text-[var(--text-secondary)]">
                Target: <strong>{current.sets.length} × {current.repRange}</strong>{" "}
                · Rec. {current.rest}
              </div>
              {prevRecord && (
                <div className="text-xs text-[var(--text-tertiary)] tabular-nums">
                  Ultima volta: {prevRecord.text}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setShowInfoSheet(true)}
              className="shrink-0 w-10 h-10 rounded-full bg-[var(--bg-subtle)] text-[var(--text-secondary)] flex items-center justify-center active:scale-95 transition"
              aria-label="Info, video e opzioni esercizio"
            >
              <Info className="w-5 h-5" />
            </button>
          </div>

          {/* Clean Set Rows */}
          <div className="space-y-2.5">
            <div className="grid grid-cols-[26px_1fr_64px_52px_44px] gap-2 px-1 text-[10px] font-bold uppercase tracking-wider text-[var(--text-tertiary)]">
              <span className="text-center">#</span>
              <span className="text-center">Kg</span>
              <span className="text-center">Rip</span>
              <span className="text-center">RPE</span>
              <span className="text-center">OK</span>
            </div>

            {current.sets.map((st) => {
              const isNext = nextUncompletedSet?.setNumber === st.setNumber;
              return (
                <div key={st.setNumber} className="space-y-1.5">
                  <div
                    className={`grid grid-cols-[26px_1fr_64px_52px_44px] gap-2 items-center p-2 rounded-2xl transition ${
                      st.completed
                        ? "bg-[#34C759]/12"
                        : isNext
                        ? "bg-[var(--bg-elevated)] ring-1 ring-[var(--accent-primary)]/35"
                        : "bg-[var(--bg-elevated)]"
                    }`}
                  >
                    <span className="text-xs font-bold text-center text-[var(--text-secondary)] tabular-nums">
                      {st.setNumber}
                    </span>

                    {/* Kg control */}
                    <div className="flex items-center bg-[var(--bg-card)] rounded-xl border border-[var(--border-subtle)] h-11 overflow-hidden">
                      <button
                        type="button"
                        onClick={() =>
                          updateDraftSet(current.programExerciseId, st.setNumber, {
                            weight: Math.max(0, (st.weight || 0) - 2.5),
                          })
                        }
                        aria-label="Riduci 2.5 kg"
                        className="w-9 h-full flex items-center justify-center text-[var(--text-secondary)] active:bg-[var(--bg-subtle)]"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <input
                        type="number"
                        step="0.5"
                        inputMode="decimal"
                        value={st.weight || ""}
                        placeholder="0"
                        onChange={(e) =>
                          updateDraftSet(current.programExerciseId, st.setNumber, {
                            weight: Number(e.target.value) || 0,
                          })
                        }
                        className="w-full min-w-0 text-center text-base font-bold tabular-nums bg-transparent outline-none"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          updateDraftSet(current.programExerciseId, st.setNumber, {
                            weight: (st.weight || 0) + 2.5,
                          })
                        }
                        aria-label="Aumenta 2.5 kg"
                        className="w-9 h-full flex items-center justify-center text-[var(--text-secondary)] active:bg-[var(--bg-subtle)]"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {/* Reps */}
                    <input
                      type="number"
                      inputMode="numeric"
                      value={st.reps || ""}
                      placeholder="8"
                      onChange={(e) =>
                        updateDraftSet(current.programExerciseId, st.setNumber, {
                          reps: Number(e.target.value) || 0,
                        })
                      }
                      className="w-full h-11 text-center text-base font-bold tabular-nums bg-[var(--bg-card)] border border-[var(--border-subtle)] rounded-xl outline-none"
                    />

                    {/* RPE tap pill */}
                    <button
                      type="button"
                      onClick={() =>
                        setRpeTargetSet(
                          rpeTargetSet === st.setNumber ? null : st.setNumber
                        )
                      }
                      className="w-full h-11 rounded-xl bg-[var(--bg-card)] border border-[var(--border-subtle)] text-xs font-bold tabular-nums"
                    >
                      {st.rpe ?? "8.5"}
                    </button>

                    {/* Check circle */}
                    <button
                      type="button"
                      onClick={() => {
                        const nextDone = !st.completed;
                        updateDraftSet(current.programExerciseId, st.setNumber, {
                          completed: nextDone,
                        });
                        if (nextDone) startTimer(restDefaultSec);
                      }}
                      aria-label={`Serie ${st.setNumber} completata`}
                      className={`w-11 h-11 rounded-full flex items-center justify-center mx-auto transition active:scale-90 ${
                        st.completed
                          ? "bg-[#34C759] text-white"
                          : "bg-[var(--bg-card)] border border-[var(--border-hairline)] text-[var(--text-tertiary)]"
                      }`}
                    >
                      <Check className="w-5 h-5 stroke-[2.6]" />
                    </button>
                  </div>

                  {/* Inline RPE Picker only when tapped */}
                  {rpeTargetSet === st.setNumber && (
                    <div className="flex items-center justify-between gap-1 px-2 py-2 rounded-xl bg-[var(--bg-subtle)]">
                      {RPE_OPTIONS.map((r) => (
                        <button
                          key={r}
                          type="button"
                          onClick={() => {
                            updateDraftSet(
                              current.programExerciseId,
                              st.setNumber,
                              { rpe: r }
                            );
                            setRpeTargetSet(null);
                          }}
                          className={`flex-1 py-1.5 rounded-lg text-xs font-bold tabular-nums transition ${
                            st.rpe === r
                              ? "bg-[var(--accent-primary)] text-white"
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

          {/* Subtle single summary footer */}
          {currentBestE1rm > 0 && (
            <div className="pt-2 border-t border-[var(--border-subtle)] flex items-center justify-between text-xs">
              <span className="text-[var(--text-secondary)] tabular-nums">
                e1RM stimato:{" "}
                <strong className="text-[var(--text-primary)]">
                  {currentBestE1rm} kg
                </strong>
              </span>
              {isNewPr && (
                <span className="inline-flex items-center gap-1 font-bold text-[#FF9500]">
                  <Trophy className="w-3.5 h-3.5" /> Nuovo PR
                </span>
              )}
            </div>
          )}
        </section>
      </div>

      {/* Fixed Bottom 1-Thumb Bar */}
      <div className="fixed bottom-0 left-0 right-0 z-30 glass-bar pb-safe">
        <div className="max-w-lg mx-auto px-4 pt-3 pb-1 flex items-center gap-2.5">
          <button
            type="button"
            disabled={safeIdx === 0}
            onClick={() => {
              setActiveIndex((i) => Math.max(0, i - 1));
              setRpeTargetSet(null);
            }}
            aria-label="Esercizio precedente"
            className="w-12 h-12 rounded-2xl bg-[var(--bg-subtle)] text-[var(--text-primary)] flex items-center justify-center disabled:opacity-35 active:scale-95 transition shrink-0"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={handlePrimaryAction}
            className={`flex-1 h-12 rounded-2xl text-white font-semibold text-sm shadow-sm active:scale-[0.98] transition px-3 truncate ${primaryBtnColor}`}
          >
            {primaryBtnLabel}
          </button>

          <button
            type="button"
            disabled={safeIdx === enriched.length - 1}
            onClick={() => {
              setActiveIndex((i) => Math.min(enriched.length - 1, i + 1));
              setRpeTargetSet(null);
            }}
            aria-label="Esercizio successivo"
            className="w-12 h-12 rounded-2xl bg-[var(--bg-subtle)] text-[var(--text-primary)] flex items-center justify-center disabled:opacity-35 active:scale-95 transition shrink-0"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Exercise Info, Video & Options BottomSheet */}
      <BottomSheet
        open={showInfoSheet}
        title={current.exerciseName}
        subtitle={`${current.targetMuscle} · Target ${current.sets.length}×${current.repRange}`}
        onClose={() => setShowInfoSheet(false)}
      >
        <div className="space-y-4">
          {current.videoUrl && (
            <a
              href={current.videoUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full py-3.5 px-4 rounded-2xl bg-[var(--accent-primary)] text-white text-sm font-semibold flex items-center justify-center gap-2"
            >
              Apri Video Esecuzione
              <ExternalLink className="w-4 h-4" />
            </a>
          )}

          {current.ptNotes && (
            <div className="card-elevated p-4 space-y-1.5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-tertiary)]">
                Indicazioni del PT
              </div>
              <p className="text-sm text-[var(--text-secondary)] whitespace-pre-line leading-relaxed">
                {current.ptNotes}
              </p>
            </div>
          )}

          {/* Set count & Note */}
          <div className="space-y-2.5">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => addDraftSet(current.programExerciseId)}
                className="py-3 rounded-2xl bg-[var(--bg-subtle)] text-sm font-semibold flex items-center justify-center gap-1.5"
              >
                <Plus className="w-4 h-4 text-[var(--accent-primary)]" />
                Aggiungi Serie
              </button>
              <button
                type="button"
                disabled={current.sets.length <= 1}
                onClick={() =>
                  removeDraftSet(
                    current.programExerciseId,
                    current.sets[current.sets.length - 1].setNumber
                  )
                }
                className="py-3 rounded-2xl bg-[var(--bg-subtle)] text-sm font-semibold flex items-center justify-center gap-1.5 disabled:opacity-40"
              >
                <Trash2 className="w-4 h-4 text-[#FA114F]" />
                Togli Serie
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                setShowInfoSheet(false);
                setShowSwapModal(true);
              }}
              className="w-full py-3 rounded-2xl bg-[var(--bg-subtle)] text-sm font-semibold flex items-center justify-center gap-2"
            >
              <ArrowLeftRight className="w-4 h-4" />
              Sostituisci Esercizio
            </button>

            <textarea
              rows={2}
              placeholder="Nota personale per questo esercizio..."
              value={current.note || ""}
              onChange={(e) =>
                updateDraftExerciseNote(
                  current.programExerciseId,
                  e.target.value
                )
              }
              className="w-full p-3.5 rounded-2xl bg-[var(--bg-elevated)] outline-none resize-none"
            />
          </div>
        </div>
      </BottomSheet>

      {/* Swap Exercise Library Modal */}
      <ExerciseLibraryModal
        open={showSwapModal}
        title="Sostituisci Esercizio"
        onClose={() => setShowSwapModal(false)}
        onSelect={(newEx) => {
          swapDraftExercise(current.programExerciseId, newEx);
          setShowSwapModal(false);
        }}
      />

      {/* Finish / Cancel Session BottomSheet */}
      <BottomSheet
        open={showFinishSheet}
        title="Concludi Sessione"
        subtitle={`${doneSets} su ${totalSets} serie completate · ${elapsedMin} min (${Math.round(sessionProgressPct)}%)`}
        onClose={() => setShowFinishSheet(false)}
      >
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-2">
              Difficoltà (1 facile · 5 massima)
            </label>
            <div className="grid grid-cols-5 gap-2">
              {[1, 2, 3, 4, 5].map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDifficulty(d)}
                  className={`h-11 rounded-xl text-sm font-bold transition ${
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
            <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-2">
              Sensazione generale
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  "Sopra le attese",
                  "In linea",
                  "Più dura del previsto",
                ] as const
              ).map((o) => (
                <button
                  key={o}
                  type="button"
                  onClick={() => setOutcome(o)}
                  className={`py-2.5 px-2 rounded-xl text-xs font-semibold leading-tight transition ${
                    outcome === o
                      ? "bg-[var(--accent-primary)] text-white"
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
            placeholder="Nota veloce sulla sessione (facoltativa)..."
            value={sessionNotes}
            onChange={(e) => setSessionNotes(e.target.value)}
            className="w-full p-3.5 rounded-2xl bg-[var(--bg-elevated)] outline-none resize-none"
          />

          <div className="space-y-2 pt-1">
            <button
              type="button"
              onClick={() => {
                setShowFinishSheet(false);
                completeWorkout({
                  difficulty,
                  outcome,
                  notes: sessionNotes.trim() || undefined,
                });
              }}
              className="w-full h-12 rounded-2xl bg-[#34C759] text-white font-bold text-sm"
            >
              Salva Allenamento
            </button>
            <button
              type="button"
              onClick={() => {
                if (
                  window.confirm(
                    "Vuoi scartare l'allenamento in corso senza salvarlo?"
                  )
                ) {
                  setShowFinishSheet(false);
                  cancelDraft();
                }
              }}
              className="w-full py-3 rounded-2xl text-xs font-semibold text-[#FA114F]"
            >
              Scarta senza salvare
            </button>
          </div>
        </div>
      </BottomSheet>
    </div>
  );
}
