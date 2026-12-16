"use client";

import React, { useMemo, useState } from "react";
import {
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Edit3,
  ExternalLink,
  Play,
  Plus,
  Trash2,
} from "lucide-react";
import {
  calculateSessionSetsCount,
  calculateWeeklyVolume,
  groupExercisesByJumpSet,
} from "@/lib/rpe";
import { useAppStore } from "@/lib/store";
import { ExerciseLibraryModal } from "@/components/ExerciseLibraryModal";
import { WorkoutPlayer } from "@/components/WorkoutPlayer";

export function PalestraView() {
  const {
    state,
    setActiveMicrocycle,
    startWorkout,
    updateProgramExercise,
    addExerciseToSession,
    removeExerciseFromSession,
  } = useAppStore();

  const [showLibrary, setShowLibrary] = useState(false);
  const [addTargetSessionId, setAddTargetSessionId] = useState<string | null>(
    null
  );
  const [editingSessionId, setEditingSessionId] = useState<string | null>(null);
  const [showRules, setShowRules] = useState(false);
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

  // If a workout draft is active, show the live player full screen inside Palestra tab
  if (state.activeDraft) {
    return <WorkoutPlayer onExit={() => {}} />;
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <header className="flex items-center justify-between gap-2 pt-1">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Palestra</h1>
          <p className="text-xs text-[var(--text-secondary)]">
            Protocollo 8/9 settimane · Jump Set 1 ↔ 2
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowLibrary(true)}
          className="px-3.5 py-2 rounded-full card-surface text-xs font-semibold flex items-center gap-1.5 text-[#007AFF] active:scale-95 transition"
        >
          <BookOpen className="w-3.5 h-3.5" />
          Esercizi ({state.exercises.length})
        </button>
      </header>

      {/* Microcycle Selector */}
      <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
        {state.microcycles.map((mc) => {
          const active = mc.id === activeMc?.id;
          const doneCount = state.workoutLogs.filter(
            (w) => w.microcycleId === mc.id
          ).length;
          return (
            <button
              key={mc.id}
              type="button"
              onClick={() => setActiveMicrocycle(mc.id)}
              className={`px-3.5 py-2 rounded-2xl text-xs font-bold whitespace-nowrap transition flex items-center gap-1.5 ${
                active
                  ? "bg-[#007AFF] text-white shadow-xs"
                  : "card-surface text-[var(--text-secondary)]"
              }`}
            >
              <span>{mc.shortLabel}</span>
              {doneCount > 0 && (
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[10px] ${
                    active
                      ? "bg-white/25 text-white"
                      : "bg-[#34C759]/15 text-[#34C759]"
                  }`}
                >
                  {doneCount}/4
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Weekly Volume Summary & PT Rules */}
      {activeMc && (
        <section className="card-surface p-3.5 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-[var(--text-tertiary)]">
              Volume {activeMc.label}
            </span>
            <button
              type="button"
              onClick={() => setShowRules((r) => !r)}
              className="text-xs font-semibold text-[#5E5CE6] flex items-center gap-1"
            >
              Regole PT
              {showRules ? (
                <ChevronUp className="w-3.5 h-3.5" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
            </button>
          </div>

          <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {weeklyVolume.map((v) => (
              <span
                key={v.muscle}
                className="px-2.5 py-1 rounded-full bg-[var(--bg-subtle)] text-[11px] font-semibold whitespace-nowrap tabular-nums"
              >
                {v.muscle}:{" "}
                <span className="text-[#007AFF]">{v.sets}s</span>
              </span>
            ))}
          </div>

          {showRules && (
            <div className="pt-2 border-t border-[var(--border-subtle)] space-y-1.5 text-xs text-[var(--text-secondary)]">
              {state.ptRules.map((rule, idx) => (
                <p key={idx} className="leading-relaxed">
                  • {rule}
                </p>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Sessions List */}
      <div className="space-y-3">
        {activeMc?.sessions.map((session) => {
          const isDone = completedInMc.has(session.id);
          const isEditing = editingSessionId === session.id;
          const isExpanded =
            isEditing || expandedSessionId === session.id || !isDone;
          const groups = groupExercisesByJumpSet(session.exercises);
          const muscles = Array.from(
            new Set(session.exercises.map((e) => e.targetMuscle))
          );

          return (
            <section key={session.id} className="card-surface p-4 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div
                  className="min-w-0 flex-1 cursor-pointer"
                  onClick={() =>
                    setExpandedSessionId(
                      expandedSessionId === session.id ? null : session.id
                    )
                  }
                >
                  <div className="flex items-center gap-2">
                    <h2 className="text-base font-bold">{session.title}</h2>
                    {isDone && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[#34C759]/15 text-[#34C759]">
                        <CheckCircle2 className="w-3 h-3" /> Fatta
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                    {calculateSessionSetsCount(session)} serie ·{" "}
                    {muscles.slice(0, 4).join(" · ")}
                  </p>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      setEditingSessionId(isEditing ? null : session.id)
                    }
                    className={`p-2 rounded-xl transition ${
                      isEditing
                        ? "bg-[#5E5CE6] text-white"
                        : "bg-[var(--bg-subtle)] text-[var(--text-secondary)]"
                    }`}
                    title="Modifica scheda"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => startWorkout(activeMc.id, session)}
                    className="px-3.5 py-2 rounded-xl bg-[#007AFF] text-white text-xs font-bold flex items-center gap-1 active:scale-95 transition"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    Inizia
                  </button>
                </div>
              </div>

              {isExpanded && (
                <div className="space-y-2 pt-1">
                  {groups.map((grp) => (
                    <div
                      key={grp.group}
                      className="pl-2.5 border-l-2 border-[#5E5CE6]/45 space-y-1.5"
                    >
                      {grp.items.map((ex) => (
                        <div
                          key={ex.id}
                          className="card-elevated px-3 py-2 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#5E5CE6]/15 text-[#5E5CE6]">
                                {grp.group}
                                {ex.jumpSetOrder}
                              </span>
                              <span className="text-[11px] font-medium text-[var(--text-tertiary)] truncate">
                                {ex.targetMuscle}
                              </span>
                            </div>
                            <div className="text-xs font-semibold truncate mt-0.5">
                              {ex.exerciseName}
                            </div>

                            {isEditing && (
                              <div className="flex items-center gap-2 mt-2">
                                <label className="text-[11px] text-[var(--text-secondary)] flex items-center gap-1">
                                  Serie:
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
                                    className="w-12 px-1.5 py-0.5 rounded bg-[var(--bg-card)] border border-[var(--border-subtle)] text-center font-bold"
                                  />
                                </label>
                                <label className="text-[11px] text-[var(--text-secondary)] flex items-center gap-1">
                                  Rip:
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
                                    className="w-16 px-1.5 py-0.5 rounded bg-[var(--bg-card)] border border-[var(--border-subtle)] text-center font-bold"
                                  />
                                </label>
                              </div>
                            )}
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            {!isEditing ? (
                              <>
                                <span className="text-xs font-bold tabular-nums text-[var(--text-secondary)]">
                                  {ex.sets}×{ex.repRange}
                                </span>
                                {ex.videoUrl && (
                                  <a
                                    href={ex.videoUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-[#FA114F]"
                                    title="Apri video"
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
                                className="p-1.5 rounded-lg bg-[#FA114F]/12 text-[#FA114F]"
                                title="Rimuovi esercizio"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  ))}

                  {isEditing && (
                    <button
                      type="button"
                      onClick={() => setAddTargetSessionId(session.id)}
                      className="w-full py-2.5 rounded-xl border border-dashed border-[#007AFF]/50 text-[#007AFF] text-xs font-semibold flex items-center justify-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" /> Aggiungi esercizio alla{" "}
                      {session.title}
                    </button>
                  )}
                </div>
              )}
            </section>
          );
        })}
      </div>

      {/* Browse 192 Exercises Modal */}
      <ExerciseLibraryModal
        open={showLibrary}
        onClose={() => setShowLibrary(false)}
      />

      {/* Add Exercise to Session Modal */}
      <ExerciseLibraryModal
        open={Boolean(addTargetSessionId)}
        title="Aggiungi Esercizio alla Sessione"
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
