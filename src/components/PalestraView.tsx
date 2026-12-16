"use client";

import React, { useMemo, useState } from "react";
import {
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Info,
  Play,
  Plus,
  Trash2,
  Trophy,
} from "lucide-react";
import {
  calculateSessionSetsCount,
  calculateWeeklyVolume,
  groupExercisesByJumpSet,
} from "@/lib/rpe";
import { useAppStore } from "@/lib/store";
import { BottomSheet } from "@/components/BottomSheet";
import { ExerciseLibraryModal } from "@/components/ExerciseLibraryModal";
import { WorkoutPlayer } from "@/components/WorkoutPlayer";

export function PalestraView({
  onMinimizePlayer,
}: {
  onMinimizePlayer: () => void;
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
  } = useAppStore();

  const [showLibrary, setShowLibrary] = useState(false);
  const [showVolumeSheet, setShowVolumeSheet] = useState(false);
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

  // Celebration screen rendered reliably even after activeDraft becomes null
  if (lastCompletedWorkout) {
    return (
      <div className="min-h-[72vh] flex items-center justify-center">
        <div className="w-full card-surface p-6 text-center space-y-5">
          <div className="w-16 h-16 mx-auto rounded-full bg-[#34C759]/15 text-[#34C759] flex items-center justify-center">
            <Trophy className="w-8 h-8" />
          </div>

          <div className="space-y-1">
            <h2 className="text-2xl font-bold tracking-tight">
              Allenamento Salvato
            </h2>
            <p className="text-sm text-[var(--text-secondary)]">
              {lastCompletedWorkout.microcycleLabel} ·{" "}
              {lastCompletedWorkout.sessionTitle}
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div className="card-elevated p-3.5">
              <div className="text-[11px] text-[var(--text-tertiary)] font-medium">
                Durata
              </div>
              <div className="text-lg font-bold tabular-nums mt-0.5">
                {lastCompletedWorkout.durationMinutes}m
              </div>
            </div>
            <div className="card-elevated p-3.5">
              <div className="text-[11px] text-[var(--text-tertiary)] font-medium">
                Serie
              </div>
              <div className="text-lg font-bold tabular-nums mt-0.5">
                {lastCompletedWorkout.completedSets}
              </div>
            </div>
            <div className="card-elevated p-3.5">
              <div className="text-[11px] text-[var(--text-tertiary)] font-medium">
                Volume
              </div>
              <div className="text-lg font-bold tabular-nums mt-0.5">
                {lastCompletedWorkout.totalTonnage} kg
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={dismissCompletedSummary}
            className="w-full h-12 rounded-2xl bg-[var(--accent-primary)] text-white font-semibold text-sm active:scale-[0.98] transition"
          >
            Fatto
          </button>
        </div>
      </div>
    );
  }

  if (state.activeDraft) {
    return <WorkoutPlayer onMinimize={onMinimizePlayer} />;
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <header className="flex items-end justify-between gap-2 pt-1">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-tertiary)]">
            Protocollo 8/9 Settimane
          </p>
          <h1 className="text-[28px] font-bold tracking-tight leading-tight mt-0.5">
            Palestra
          </h1>
        </div>

        <div className="flex items-center gap-2 pb-0.5">
          <button
            type="button"
            onClick={() => setShowVolumeSheet(true)}
            aria-label="Volume settimanale e regole PT"
            className="w-9 h-9 rounded-full card-surface flex items-center justify-center text-[var(--text-secondary)] active:scale-95 transition"
          >
            <Info className="w-[18px] h-[18px]" />
          </button>
          <button
            type="button"
            onClick={() => setShowLibrary(true)}
            aria-label="Parco esercizi"
            className="h-9 px-3.5 rounded-full card-surface text-xs font-semibold text-[var(--accent-primary)] flex items-center gap-1.5 active:scale-95 transition"
          >
            <BookOpen className="w-3.5 h-3.5" />
            {state.exercises.length}
          </button>
        </div>
      </header>

      {/* Clean Week Pills */}
      <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
        {state.microcycles.map((mc) => {
          const active = mc.id === activeMc?.id;
          const doneCount = new Set(
            state.workoutLogs
              .filter((w) => w.microcycleId === mc.id)
              .map((w) => w.sessionId)
          ).size;
          const allDone = doneCount >= mc.sessions.length;

          return (
            <button
              key={mc.id}
              type="button"
              onClick={() => {
                setActiveMicrocycle(mc.id);
                setExpandedSessionId(null);
                setEditingSessionId(null);
              }}
              className={`h-9 px-3.5 rounded-full text-xs font-semibold whitespace-nowrap transition flex items-center gap-1.5 ${
                active
                  ? "bg-[var(--text-primary)] text-[var(--bg-canvas)]"
                  : "card-surface text-[var(--text-secondary)]"
              }`}
            >
              <span>S{mc.label.replace("Settimana ", "")}</span>
              {allDone && <CheckCircle2 className="w-3.5 h-3.5 text-[#34C759]" />}
              {!allDone && doneCount > 0 && (
                <span className="text-[10px] opacity-75 tabular-nums">
                  {doneCount}/4
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* 4 Minimal Session Cards */}
      <div className="space-y-3">
        {activeMc?.sessions.map((session) => {
          const isDone = completedInMc.has(session.id);
          const isEditing = editingSessionId === session.id;
          const isExpanded = isEditing || expandedSessionId === session.id;
          const groups = groupExercisesByJumpSet(session.exercises);
          const muscles = Array.from(
            new Set(session.exercises.map((e) => e.targetMuscle))
          );

          return (
            <section key={session.id} className="card-surface overflow-hidden">
              <div className="p-4 flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() =>
                    setExpandedSessionId(isExpanded ? null : session.id)
                  }
                  className="min-w-0 flex-1 text-left"
                >
                  <div className="flex items-center gap-2">
                    <h2 className="text-[17px] font-bold tracking-tight">
                      {session.title}
                    </h2>
                    {isDone && (
                      <CheckCircle2 className="w-4 h-4 text-[#34C759] shrink-0" />
                    )}
                    <span className="text-[var(--text-tertiary)]">
                      {isExpanded ? (
                        <ChevronUp className="w-4 h-4" />
                      ) : (
                        <ChevronDown className="w-4 h-4" />
                      )}
                    </span>
                  </div>
                  <p className="text-xs text-[var(--text-secondary)] mt-0.5 truncate">
                    {muscles.slice(0, 4).join(" · ")} ·{" "}
                    {calculateSessionSetsCount(session)} serie
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => startWorkout(activeMc.id, session)}
                  className={`h-10 px-4 rounded-full text-xs font-semibold flex items-center gap-1.5 shrink-0 active:scale-95 transition ${
                    isDone
                      ? "bg-[var(--bg-subtle)] text-[var(--text-primary)]"
                      : "bg-[var(--accent-primary)] text-white"
                  }`}
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  {isDone ? "Ripeti" : "Inizia"}
                </button>
              </div>

              {isExpanded && (
                <div className="px-4 pb-4 pt-1 border-t border-[var(--border-subtle)] space-y-3">
                  {groups.map((grp) => (
                    <div
                      key={grp.group}
                      className="pl-3 border-l-2 border-[#5E5CE6]/45 space-y-2 mt-2.5"
                    >
                      {grp.items.map((ex) => (
                        <div
                          key={ex.id}
                          className="flex items-center justify-between gap-2 py-1"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="text-xs font-semibold truncate">
                              <span className="text-[#5E5CE6] mr-1.5 font-bold">
                                {grp.group}
                                {ex.jumpSetOrder}
                              </span>
                              {ex.exerciseName}
                            </div>
                            <div className="text-[11px] text-[var(--text-tertiary)]">
                              {ex.targetMuscle} · Rec. {ex.rest}
                            </div>

                            {isEditing && (
                              <div className="flex items-center gap-3 mt-2">
                                <label className="text-xs text-[var(--text-secondary)] flex items-center gap-1.5">
                                  Serie
                                  <input
                                    type="number"
                                    min={1}
                                    max={10}
                                    value={ex.sets}
                                    onChange={(e) =>
                                      updateProgramExercise(
                                        activeMc.id,
                                        session.id,
                                        ex.id,
                                        { sets: Number(e.target.value) || 3 }
                                      )
                                    }
                                    className="w-14 h-9 rounded-lg bg-[var(--bg-elevated)] text-center font-bold"
                                  />
                                </label>
                                <label className="text-xs text-[var(--text-secondary)] flex items-center gap-1.5">
                                  Rip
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
                                    className="w-20 h-9 rounded-lg bg-[var(--bg-elevated)] text-center font-bold"
                                  />
                                </label>
                              </div>
                            )}
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            {!isEditing ? (
                              <>
                                <span className="text-xs font-semibold tabular-nums text-[var(--text-secondary)]">
                                  {ex.sets}×{ex.repRange}
                                </span>
                                {ex.videoUrl && (
                                  <a
                                    href={ex.videoUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-[var(--text-tertiary)] hover:text-[var(--accent-primary)] p-1"
                                    aria-label="Video"
                                  >
                                    <ExternalLink className="w-3.5 h-3.5" />
                                  </a>
                                )}
                              </>
                            ) : (
                              <button
                                type="button"
                                onClick={() =>
                                  removeExerciseFromSession(
                                    activeMc.id,
                                    session.id,
                                    ex.id
                                  )
                                }
                                className="p-2 rounded-lg text-[#FA114F]"
                                aria-label="Rimuovi"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  ))}

                  <div className="pt-2 border-t border-[var(--border-subtle)] flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() =>
                        setEditingSessionId(isEditing ? null : session.id)
                      }
                      className="text-xs font-semibold text-[var(--text-secondary)]"
                    >
                      {isEditing ? "Fine modifica" : "Modifica scheda"}
                    </button>

                    {isEditing && (
                      <button
                        type="button"
                        onClick={() => setAddTargetSessionId(session.id)}
                        className="text-xs font-semibold text-[var(--accent-primary)] flex items-center gap-1"
                      >
                        <Plus className="w-3.5 h-3.5" /> Aggiungi esercizio
                      </button>
                    )}
                  </div>
                </div>
              )}
            </section>
          );
        })}
      </div>

      {/* Weekly Volume & PT Rules Sheet */}
      <BottomSheet
        open={showVolumeSheet}
        title={activeMc?.label || "Dettagli Settimana"}
        subtitle="Volume settimanale per muscolo e note del PT"
        onClose={() => setShowVolumeSheet(false)}
      >
        <div className="space-y-4">
          <div className="ios-grouped">
            {weeklyVolume.map((v) => (
              <div
                key={v.muscle}
                className="ios-row px-4 py-2.5 flex items-center justify-between text-sm"
              >
                <span>{v.muscle}</span>
                <span className="font-bold tabular-nums text-[var(--accent-primary)]">
                  {v.sets} serie
                </span>
              </div>
            ))}
          </div>

          {state.ptRules.length > 0 && (
            <div className="card-elevated p-4 space-y-1.5 text-xs text-[var(--text-secondary)] leading-relaxed">
              <div className="font-bold uppercase tracking-wider text-[11px] text-[var(--text-tertiary)]">
                Note del PT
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
        title="Aggiungi Esercizio"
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
