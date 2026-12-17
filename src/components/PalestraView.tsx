"use client";

import React, { useMemo, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  ExternalLink,
  Info,
  Pencil,
  Play,
  Plus,
  Trash2,
} from "lucide-react";
import {
  calculateSessionSetsCount,
  calculateWeeklyVolume,
  parseRestSeconds,
} from "@/lib/rpe";
import { useAppStore } from "@/lib/store";
import {
  formatItalianNumber,
  formatRestDurationLabel,
  splitExerciseTitle,
} from "@/lib/format";
import { DEFAULT_REST_SECONDS } from "@/lib/tokens";
import { BottomSheet } from "@/components/BottomSheet";
import { ExerciseLibraryModal } from "@/components/ExerciseLibraryModal";
import { SessionSummaryScreen } from "@/components/SessionSummaryScreen";
import { WorkoutPlayer } from "@/components/WorkoutPlayer";
import { GhisaButton, GhisaEmptyState } from "@/components/ghisa/Primitives";

const REST_CHOICES = [45, 60, 90, 120, 150, 180];
const STEP_CHOICES_KG = [1, 1.25, 2.5, 5];

export function PalestraView({
  onMinimizePlayer,
  onGoHome,
}: {
  onMinimizePlayer: () => void;
  onGoHome?: () => void;
}) {
  const {
    state,
    lastCompletedWorkout,
    dismissCompletedSummary,
    setActiveMicrocycle,
    startWorkout,
    updateProgramExercise,
    addExerciseToSession,
    removeExerciseFromSession,
    reorderSessionExercises,
    createProgramSession,
    renameProgramSession,
    deleteProgramSession,
  } = useAppStore();

  const [showLibrary, setShowLibrary] = useState(false);
  const [showVolumeSheet, setShowVolumeSheet] = useState(false);
  const [showNewSessionSheet, setShowNewSessionSheet] = useState(false);
  const [newSessionTitle, setNewSessionTitle] = useState("");
  const [addTargetSessionId, setAddTargetSessionId] = useState<string | null>(
    null
  );
  const [editingSessionId, setEditingSessionId] = useState<string | null>(null);
  const [expandedSessionId, setExpandedSessionId] = useState<string | null>(
    null
  );

  const activeMc =
    state.microcycles.find((m) => m.id === state.activeMicrocycleId) ||
    state.microcycles[0];

  const weeklyVolume = useMemo(
    () => (activeMc ? calculateWeeklyVolume(activeMc) : []),
    [activeMc]
  );

  const completedInMc = useMemo(() => {
    return new Set(
      state.workoutLogs
        .filter((w) => w.microcycleId === activeMc?.id)
        .map((w) => w.sessionId)
    );
  }, [state.workoutLogs, activeMc?.id]);

  // Ghisa Session Summary screen rendered reliably after workout completion
  if (lastCompletedWorkout) {
    return (
      <SessionSummaryScreen
        workout={lastCompletedWorkout}
        onDone={() => {
          dismissCompletedSummary();
          onGoHome?.();
        }}
      />
    );
  }

  if (state.activeDraft) {
    return <WorkoutPlayer onMinimize={onMinimizePlayer} />;
  }

  const handleCreateSession = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeMc) return;
    const created = createProgramSession(activeMc.id, newSessionTitle);
    setNewSessionTitle("");
    setShowNewSessionSheet(false);
    setExpandedSessionId(created.id);
    setEditingSessionId(created.id);
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <header className="flex items-end justify-between gap-2 pt-1">
        <div>
          <p className="text-[14px] font-semibold uppercase tracking-wider text-[var(--ghisa-text-muted)]">
            Programma & Esercizi
          </p>
          <h1 className="font-display text-[44px] uppercase leading-none mt-1">
            Schede
          </h1>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowVolumeSheet(true)}
            aria-label="Volume settimanale e note PT"
            className="ghisa-pressable w-12 h-12 rounded-full bg-[var(--ghisa-surface)] border border-[var(--ghisa-border-strong)] flex items-center justify-center text-[var(--ghisa-text)]"
          >
            <Info className="w-5 h-5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => setShowLibrary(true)}
            aria-label={`Parco esercizi (${state.exercises.length})`}
            className="ghisa-pressable min-h-[48px] px-3.5 rounded-full bg-[var(--ghisa-surface)] border border-[var(--ghisa-border-strong)] text-[14px] font-bold text-[var(--ghisa-accent)] flex items-center gap-1.5 tabular-nums"
          >
            <BookOpen className="w-4 h-4" aria-hidden="true" />
            {state.exercises.length}
          </button>
        </div>
      </header>

      {/* Microcycle Week Pills */}
      <div className="flex gap-2 overflow-x-auto no-scrollbar pb-0.5">
        {state.microcycles.map((mc) => {
          const active = mc.id === activeMc?.id;
          const doneCount = new Set(
            state.workoutLogs
              .filter((w) => w.microcycleId === mc.id)
              .map((w) => w.sessionId)
          ).size;
          const allDone =
            mc.sessions.length > 0 && doneCount >= mc.sessions.length;

          return (
            <button
              key={mc.id}
              type="button"
              onClick={() => {
                setActiveMicrocycle(mc.id);
                setExpandedSessionId(null);
                setEditingSessionId(null);
              }}
              aria-pressed={active}
              className={`ghisa-pressable min-h-[48px] px-4 rounded-full font-display text-[20px] uppercase whitespace-nowrap flex items-center gap-1.5 border ${
                active
                  ? "bg-[var(--ghisa-accent)] text-[var(--ghisa-on-accent)] border-[var(--ghisa-accent)]"
                  : "bg-[var(--ghisa-surface)] text-[var(--ghisa-text-muted)] border-[var(--ghisa-border)]"
              }`}
            >
              <span>S{mc.label.replace("Settimana ", "")}</span>
              {allDone && <CheckCircle2 className="w-4 h-4" aria-hidden="true" />}
              {!allDone && doneCount > 0 && (
                <span className="text-[14px] opacity-80">
                  {doneCount}/{mc.sessions.length}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Create New Scheda action */}
      <GhisaButton
        variant="secondary"
        size="md"
        fullWidth
        onClick={() => setShowNewSessionSheet(true)}
      >
        <Plus className="w-5 h-5 text-[var(--ghisa-accent)]" aria-hidden="true" />
        Nuova scheda in {activeMc?.shortLabel || "settimana"}
      </GhisaButton>

      {/* Session Cards */}
      {activeMc && activeMc.sessions.length === 0 ? (
        <GhisaEmptyState
          icon={<ClipboardList className="w-7 h-7" />}
          title="Nessuna scheda in questa settimana"
          description="Crea una nuova scheda e aggiungi i tuoi esercizi con serie, ripetizioni e pausa target."
          actionLabel="Crea scheda"
          onAction={() => setShowNewSessionSheet(true)}
        />
      ) : (
        <div className="space-y-3.5">
          {activeMc?.sessions.map((session) => {
            const isDone = completedInMc.has(session.id);
            const isEditing = editingSessionId === session.id;
            const isExpanded = isEditing || expandedSessionId === session.id;
            const muscles = Array.from(
              new Set(session.exercises.map((e) => e.targetMuscle))
            );
            const totalSets = calculateSessionSetsCount(session);

            return (
              <section
                key={session.id}
                className="ghisa-card overflow-hidden"
              >
                <div className="p-4 flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedSessionId(isExpanded ? null : session.id)
                    }
                    aria-expanded={isExpanded}
                    className="min-w-0 flex-1 text-left min-h-[48px] flex flex-col justify-center"
                  >
                    <div className="flex items-center gap-2">
                      <h2 className="font-display text-[30px] uppercase leading-none text-[var(--ghisa-text)] truncate">
                        {session.title}
                      </h2>
                      {isDone && (
                        <CheckCircle2
                          className="w-5 h-5 text-[var(--ghisa-accent)] shrink-0"
                          aria-label="Completata"
                        />
                      )}
                      <span
                        className="text-[var(--ghisa-text-muted)] shrink-0"
                        aria-hidden="true"
                      >
                        {isExpanded ? (
                          <ChevronUp className="w-5 h-5" />
                        ) : (
                          <ChevronDown className="w-5 h-5" />
                        )}
                      </span>
                    </div>
                    <p className="text-[14px] text-[var(--ghisa-text-muted)] mt-1 truncate tabular-nums">
                      {session.exercises.length === 0
                        ? "Nessun esercizio"
                        : `${muscles.slice(0, 3).join(" · ")} · ${totalSets} serie`}
                    </p>
                  </button>

                  <button
                    type="button"
                    disabled={session.exercises.length === 0}
                    onClick={() => startWorkout(activeMc.id, session)}
                    className={`ghisa-pressable min-h-[48px] px-4 rounded-[18px] font-display text-[20px] uppercase tracking-wide flex items-center gap-1.5 shrink-0 disabled:opacity-40 ${
                      isDone
                        ? "bg-[var(--ghisa-border)] text-[var(--ghisa-text)] border border-[var(--ghisa-border-strong)]"
                        : "bg-[var(--ghisa-accent)] text-[var(--ghisa-on-accent)]"
                    }`}
                  >
                    <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                    {isDone ? "Ripeti" : "Inizia"}
                  </button>
                </div>

                {isExpanded && (
                  <div className="px-4 pb-4 pt-3 border-t border-[var(--ghisa-border)] space-y-3">
                    {/* Session title editor when in edit mode */}
                    {isEditing && (
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          aria-label="Nome scheda"
                          value={session.title}
                          onChange={(e) =>
                            renameProgramSession(
                              activeMc.id,
                              session.id,
                              e.target.value
                            )
                          }
                          className="flex-1 min-h-[48px] px-3.5 rounded-[14px] bg-[var(--ghisa-bg)] border border-[var(--ghisa-border-strong)] text-[16px] font-semibold text-[var(--ghisa-text)] outline-none"
                        />
                        {activeMc.sessions.length > 1 && (
                          <button
                            type="button"
                            aria-label={`Elimina ${session.title}`}
                            onClick={() => {
                              if (
                                window.confirm(
                                  `Eliminare la scheda "${session.title}"?`
                                )
                              ) {
                                deleteProgramSession(activeMc.id, session.id);
                                setEditingSessionId(null);
                                setExpandedSessionId(null);
                              }
                            }}
                            className="ghisa-pressable w-12 h-12 rounded-[14px] bg-[var(--ghisa-bg)] border border-[var(--ghisa-danger)] text-[var(--ghisa-danger)] flex items-center justify-center shrink-0"
                          >
                            <Trash2 className="w-5 h-5" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    )}

                    {/* Exercise list */}
                    {session.exercises.length === 0 ? (
                      <div className="p-4 rounded-[18px] bg-[var(--ghisa-bg)] border border-[var(--ghisa-border)] text-center space-y-3">
                        <p className="text-[15px] text-[var(--ghisa-text-muted)]">
                          Nessun esercizio in questa scheda.
                        </p>
                        <GhisaButton
                          variant="primary"
                          size="md"
                          fullWidth
                          onClick={() => setAddTargetSessionId(session.id)}
                        >
                          <Plus className="w-5 h-5" aria-hidden="true" />
                          Aggiungi il primo esercizio
                        </GhisaButton>
                      </div>
                    ) : (
                      <div className="space-y-2.5">
                        {session.exercises.map((ex, idx) => {
                          const { headline } = splitExerciseTitle(ex.exerciseName);
                          const restSec =
                            ex.restSeconds ??
                            (ex.rest
                              ? parseRestSeconds(ex.rest)
                              : DEFAULT_REST_SECONDS);
                          const stepKg = ex.weightStepKg ?? 2.5;

                          return (
                            <div
                              key={ex.id}
                              className="p-3.5 rounded-[18px] bg-[var(--ghisa-bg)] border border-[var(--ghisa-border)] space-y-3"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0 flex-1">
                                  <div className="text-[14px] font-semibold text-[var(--ghisa-text-muted)]">
                                    <span className="text-[var(--ghisa-accent)] mr-1.5">
                                      {idx + 1}.
                                    </span>
                                    {ex.targetMuscle} · Pausa{" "}
                                    {formatRestDurationLabel(restSec)}
                                  </div>
                                  <div className="text-[16px] font-bold text-[var(--ghisa-text)] leading-snug mt-0.5">
                                    {headline}
                                  </div>
                                </div>

                                {!isEditing ? (
                                  <div className="flex items-center gap-1.5 shrink-0">
                                    <span className="font-display text-[22px] text-[var(--ghisa-text)] tabular-nums">
                                      {ex.sets}×{ex.repRange}
                                    </span>
                                    {ex.videoUrl && (
                                      <a
                                        href={ex.videoUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        aria-label={`Video ${headline}`}
                                        className="w-11 h-11 rounded-[12px] bg-[var(--ghisa-surface)] flex items-center justify-center text-[var(--ghisa-accent)]"
                                      >
                                        <ExternalLink className="w-4 h-4" aria-hidden="true" />
                                      </a>
                                    )}
                                  </div>
                                ) : (
                                  <div className="flex items-center gap-1 shrink-0">
                                    <button
                                      type="button"
                                      disabled={idx === 0}
                                      aria-label={`Sposta su ${headline}`}
                                      onClick={() =>
                                        reorderSessionExercises(
                                          activeMc.id,
                                          session.id,
                                          idx,
                                          idx - 1
                                        )
                                      }
                                      className="ghisa-pressable w-12 h-12 rounded-[12px] bg-[var(--ghisa-surface)] border border-[var(--ghisa-border-strong)] flex items-center justify-center disabled:opacity-30"
                                    >
                                      <ArrowUp className="w-4 h-4" aria-hidden="true" />
                                    </button>
                                    <button
                                      type="button"
                                      disabled={idx === session.exercises.length - 1}
                                      aria-label={`Sposta giù ${headline}`}
                                      onClick={() =>
                                        reorderSessionExercises(
                                          activeMc.id,
                                          session.id,
                                          idx,
                                          idx + 1
                                        )
                                      }
                                      className="ghisa-pressable w-12 h-12 rounded-[12px] bg-[var(--ghisa-surface)] border border-[var(--ghisa-border-strong)] flex items-center justify-center disabled:opacity-30"
                                    >
                                      <ArrowDown className="w-4 h-4" aria-hidden="true" />
                                    </button>
                                    <button
                                      type="button"
                                      aria-label={`Rimuovi ${headline}`}
                                      onClick={() =>
                                        removeExerciseFromSession(
                                          activeMc.id,
                                          session.id,
                                          ex.id
                                        )
                                      }
                                      className="ghisa-pressable w-12 h-12 rounded-[12px] bg-[var(--ghisa-surface)] border border-[var(--ghisa-danger)] text-[var(--ghisa-danger)] flex items-center justify-center"
                                    >
                                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                                    </button>
                                  </div>
                                )}
                              </div>

                              {/* Editable Sets / Reps / Rest / Step controls */}
                              {isEditing && (
                                <div className="space-y-2.5 pt-2 border-t border-[var(--ghisa-border)]">
                                  <div className="grid grid-cols-2 gap-2">
                                    <label className="space-y-1 text-[14px] text-[var(--ghisa-text-muted)]">
                                      <span>Serie target</span>
                                      <input
                                        type="number"
                                        min={1}
                                        max={12}
                                        value={ex.sets}
                                        onChange={(e) =>
                                          updateProgramExercise(
                                            activeMc.id,
                                            session.id,
                                            ex.id,
                                            {
                                              sets: Math.max(
                                                1,
                                                Number(e.target.value) || 3
                                              ),
                                            }
                                          )
                                        }
                                        className="w-full min-h-[48px] rounded-[12px] bg-[var(--ghisa-surface)] border border-[var(--ghisa-border-strong)] text-center font-display text-[22px] text-[var(--ghisa-text)] outline-none"
                                      />
                                    </label>
                                    <label className="space-y-1 text-[14px] text-[var(--ghisa-text-muted)]">
                                      <span>Ripetizioni target</span>
                                      <input
                                        type="text"
                                        value={ex.repRange}
                                        onChange={(e) =>
                                          updateProgramExercise(
                                            activeMc.id,
                                            session.id,
                                            ex.id,
                                            { repRange: e.target.value }
                                          )
                                        }
                                        className="w-full min-h-[48px] rounded-[12px] bg-[var(--ghisa-surface)] border border-[var(--ghisa-border-strong)] text-center font-display text-[22px] text-[var(--ghisa-text)] outline-none"
                                      />
                                    </label>
                                  </div>

                                  <div className="space-y-1">
                                    <span className="text-[14px] text-[var(--ghisa-text-muted)]">
                                      Pausa target
                                    </span>
                                    <div className="grid grid-cols-3 gap-1.5">
                                      {REST_CHOICES.map((sec) => (
                                        <button
                                          key={sec}
                                          type="button"
                                          onClick={() =>
                                            updateProgramExercise(
                                              activeMc.id,
                                              session.id,
                                              ex.id,
                                              {
                                                restSeconds: sec,
                                                rest: `${sec} s`,
                                              }
                                            )
                                          }
                                          className={`ghisa-pressable min-h-[44px] rounded-[12px] text-[14px] font-bold tabular-nums ${
                                            restSec === sec
                                              ? "bg-[var(--ghisa-accent)] text-[var(--ghisa-on-accent)]"
                                              : "bg-[var(--ghisa-surface)] border border-[var(--ghisa-border-strong)] text-[var(--ghisa-text)]"
                                          }`}
                                        >
                                          {formatRestDurationLabel(sec)}
                                        </button>
                                      ))}
                                    </div>
                                  </div>

                                  <div className="space-y-1">
                                    <span className="text-[14px] text-[var(--ghisa-text-muted)]">
                                      Passo carico (kg)
                                    </span>
                                    <div className="grid grid-cols-4 gap-1.5">
                                      {STEP_CHOICES_KG.map((stKg) => (
                                        <button
                                          key={stKg}
                                          type="button"
                                          onClick={() =>
                                            updateProgramExercise(
                                              activeMc.id,
                                              session.id,
                                              ex.id,
                                              { weightStepKg: stKg }
                                            )
                                          }
                                          className={`ghisa-pressable min-h-[44px] rounded-[12px] text-[14px] font-bold tabular-nums ${
                                            Math.abs(stepKg - stKg) < 0.01
                                              ? "bg-[var(--ghisa-accent)] text-[var(--ghisa-on-accent)]"
                                              : "bg-[var(--ghisa-surface)] border border-[var(--ghisa-border-strong)] text-[var(--ghisa-text)]"
                                          }`}
                                        >
                                          ±{formatItalianNumber(stKg, 2)}
                                        </button>
                                      ))}
                                    </div>
                                  </div>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Edit / Add controls footer */}
                    <div className="pt-2 border-t border-[var(--ghisa-border)] flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setEditingSessionId(isEditing ? null : session.id)
                        }
                        className="ghisa-pressable min-h-[48px] px-4 rounded-[16px] bg-[var(--ghisa-border)] text-[14px] font-bold text-[var(--ghisa-text)] flex items-center gap-1.5"
                      >
                        <Pencil className="w-4 h-4" aria-hidden="true" />
                        {isEditing ? "Fine modifica" : "Modifica & riordina"}
                      </button>

                      {isEditing && (
                        <button
                          type="button"
                          onClick={() => setAddTargetSessionId(session.id)}
                          className="ghisa-pressable min-h-[48px] px-4 rounded-[16px] bg-[var(--ghisa-accent)] text-[var(--ghisa-on-accent)] text-[14px] font-bold flex items-center gap-1"
                        >
                          <Plus className="w-4 h-4" aria-hidden="true" />
                          Aggiungi
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}

      {/* Create New Scheda Sheet */}
      <BottomSheet
        open={showNewSessionSheet}
        title="Nuova scheda"
        subtitle={`Verrà aggiunta a ${activeMc?.label || "questa settimana"}`}
        onClose={() => setShowNewSessionSheet(false)}
      >
        <form onSubmit={handleCreateSession} className="space-y-4">
          <input
            type="text"
            placeholder="Es. Upper A, Gambe & Core, Push..."
            aria-label="Nome della nuova scheda"
            value={newSessionTitle}
            onChange={(e) => setNewSessionTitle(e.target.value)}
            className="w-full min-h-[54px] px-4 rounded-[16px] bg-[var(--ghisa-bg)] border border-[var(--ghisa-border-strong)] text-[16px] text-[var(--ghisa-text)] outline-none"
            required
          />
          <GhisaButton type="submit" variant="primary" size="lg" fullWidth>
            Crea e aggiungi esercizi
          </GhisaButton>
        </form>
      </BottomSheet>

      {/* Weekly Volume & PT Rules Sheet */}
      <BottomSheet
        open={showVolumeSheet}
        title={activeMc?.label || "Dettagli settimana"}
        subtitle="Volume settimanale programmato e indicazioni PT"
        onClose={() => setShowVolumeSheet(false)}
      >
        <div className="space-y-4">
          <div className="ios-grouped">
            {weeklyVolume.map((v) => (
              <div
                key={v.muscle}
                className="ios-row px-4 py-3 flex items-center justify-between text-[15px]"
              >
                <span className="font-semibold">{v.muscle}</span>
                <span className="font-display text-[22px] text-[var(--ghisa-accent)] tabular-nums">
                  {v.sets} serie
                </span>
              </div>
            ))}
          </div>

          {state.ptRules.length > 0 && (
            <div className="p-4 rounded-[20px] bg-[var(--ghisa-bg)] border border-[var(--ghisa-border)] space-y-2 text-[14px] text-[var(--ghisa-text-muted)] leading-relaxed">
              <div className="font-bold uppercase tracking-wider text-[var(--ghisa-text)]">
                Indicazioni del PT
              </div>
              {state.ptRules.map((r, i) => (
                <p key={i}>• {r}</p>
              ))}
            </div>
          )}
        </div>
      </BottomSheet>

      <ExerciseLibraryModal
        open={showLibrary}
        onClose={() => setShowLibrary(false)}
      />

      <ExerciseLibraryModal
        open={Boolean(addTargetSessionId)}
        title="Aggiungi esercizio"
        onClose={() => setAddTargetSessionId(null)}
        onSelect={(ex) => {
          if (activeMc && addTargetSessionId) {
            addExerciseToSession(activeMc.id, addTargetSessionId, ex);
          }
          setAddTargetSessionId(null);
        }}
      />
    </div>
  );
}
