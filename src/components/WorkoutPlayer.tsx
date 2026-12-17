"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeftRight,
  ChevronLeft,
  Clock,
  ExternalLink,
  Flame,
  ListChecks,
  Minus,
  MoreVertical,
  Plus,
  RotateCcw,
  SkipForward,
  StickyNote,
  Trash2,
  Trophy,
  Volume2,
  VolumeX,
} from "lucide-react";
import { parseRestSeconds } from "@/lib/rpe";
import { useAppStore } from "@/lib/store";
import {
  formatItalianNumber,
  formatRestDurationLabel,
  formatSessionElapsed,
  formatWeightValue,
  formatWeightWithUnit,
  fromDisplayWeight,
  splitExerciseTitle,
  toDisplayStep,
  toDisplayWeight,
} from "@/lib/format";
import {
  cancelBackgroundRestNotification,
  ensureNotificationPermission,
  scheduleBackgroundRestNotification,
  unlockAudioContext,
  useWakeLock,
  vibrateShort,
} from "@/lib/feedback";
import {
  DEFAULT_REST_SECONDS,
  DEFAULT_WEIGHT_STEP_KG,
  GHISA_MOTION,
} from "@/lib/tokens";
import { BottomSheet } from "@/components/BottomSheet";
import { ExerciseLibraryModal } from "@/components/ExerciseLibraryModal";
import { WaveRestTimer } from "@/components/WaveRestTimer";
import { NumericKeypadSheet } from "@/components/ghisa/NumericKeypadSheet";
import {
  AnimatedHeroNumber,
  GhisaButton,
  GhisaRoundStepperButton,
} from "@/components/ghisa/Primitives";
import type { ActiveWorkoutDraft, ProgramExercise, WorkoutLog } from "@/types/app";

const RPE_OPTIONS = [6.5, 7, 7.5, 8, 8.5, 9, 9.5, 10];
const STEP_OPTIONS_KG = [0.5, 1, 1.25, 2.5, 5, 10];
const REST_PRESET_SECONDS = [45, 60, 90, 120, 150, 180];

type UndoPayload = {
  snapshot: ActiveWorkoutDraft;
  expiresAt: number;
  summary: string;
};

type PrToast = {
  exerciseName: string;
  e1rmKg: number;
  weightKg: number;
  reps: number;
};

export function WorkoutPlayer({ onMinimize }: { onMinimize: () => void }) {
  const {
    state,
    updateDraftSet,
    addDraftSet,
    removeDraftSet,
    updateDraftExerciseNote,
    swapDraftExercise,
    setDraftRestTimer,
    setDraftActiveIndex,
    toggleSkipDraftExercise,
    restoreDraftSnapshot,
    updateExerciseDefaults,
    setSoundEnabled,
    cancelDraft,
    completeWorkout,
  } = useAppStore();

  const draft = state.activeDraft;
  const unit = state.unit;

  // Keep screen awake during active workout
  useWakeLock(Boolean(draft));

  const activeIndex = draft?.activeExerciseIndex ?? 0;
  const [selectedSetNumber, setSelectedSetNumber] = useState<number | null>(null);
  const [elapsedLabel, setElapsedLabel] = useState("00:00");

  // Secondary menu & modals
  const [showMenuSheet, setShowMenuSheet] = useState(false);
  const [showSwapModal, setShowSwapModal] = useState(false);
  const [showFinishSheet, setShowFinishSheet] = useState(false);
  const [keypadTarget, setKeypadTarget] = useState<"weight" | "reps" | null>(null);

  // Finish metadata
  const [difficulty, setDifficulty] = useState(3);
  const [outcome, setOutcome] = useState<WorkoutLog["outcome"]>("In linea");
  const [sessionNotes, setSessionNotes] = useState("");

  // 5-second Undo state after tapping "SERIE FATTA"
  const [undoPayload, setUndoPayload] = useState<UndoPayload | null>(null);
  const [undoSecondsLeft, setUndoSecondsLeft] = useState(0);

  // Live PR celebration card (600ms elastic pop)
  const [livePr, setLivePr] = useState<PrToast | null>(null);

  // Pending bar-fill -> wave launch timeout ref (never blocks touches!)
  const restLaunchTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Clean up any pending launch timer on unmount
  useEffect(() => {
    return () => {
      if (restLaunchTimeoutRef.current) clearTimeout(restLaunchTimeoutRef.current);
    };
  }, []);

  // Session live elapsed clock
  useEffect(() => {
    if (!draft) return;
    const updateClock = () => {
      setElapsedLabel(formatSessionElapsed(draft.startedAt));
    };
    updateClock();
    const id = setInterval(updateClock, 1000);
    return () => clearInterval(id);
  }, [draft]);

  // 5-second Undo countdown ticker
  useEffect(() => {
    if (!undoPayload) {
      setUndoSecondsLeft(0);
      return;
    }
    const tick = () => {
      const remMs = undoPayload.expiresAt - Date.now();
      if (remMs <= 0) {
        setUndoPayload(null);
        setUndoSecondsLeft(0);
      } else {
        setUndoSecondsLeft(Math.ceil(remMs / 1000));
      }
    };
    tick();
    const id = setInterval(tick, 200);
    return () => clearInterval(id);
  }, [undoPayload]);

  // Auto-dismiss live PR toast after 3.8s
  useEffect(() => {
    if (!livePr) return;
    const t = setTimeout(() => setLivePr(null), 3800);
    return () => clearTimeout(t);
  }, [livePr]);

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

  // Previous workout sets & historical best e1RM per exerciseId
  const historyByExercise = useMemo(() => {
    const map = new Map<
      string,
      {
        lastSets: Array<{ weight: number; reps: number; rpe: number | null }>;
        bestE1rm: number;
      }
    >();
    for (const w of state.workoutLogs) {
      for (const ex of w.exercises) {
        const done = ex.sets.filter((s) => s.completed && !s.isWarmup);
        const fallbackDone = done.length > 0 ? done : ex.sets.filter((s) => s.completed);
        if (fallbackDone.length === 0) continue;
        const maxE1rm = Math.max(...fallbackDone.map((s) => s.e1rm || 0));
        if (!map.has(ex.exerciseId)) {
          map.set(ex.exerciseId, {
            lastSets: fallbackDone.map((s) => ({
              weight: s.weight,
              reps: s.reps,
              rpe: s.rpe,
            })),
            bestE1rm: maxE1rm,
          });
        } else {
          const cur = map.get(ex.exerciseId)!;
          if (maxE1rm > cur.bestE1rm) cur.bestE1rm = maxE1rm;
        }
      }
    }
    return map;
  }, [state.workoutLogs]);

  const enriched = useMemo(() => {
    if (!draft) return [];
    const skippedSet = new Set(draft.skippedExerciseIds || []);
    return draft.exercises.map((ex, idx) => {
      const pe = programExById.get(ex.programExerciseId);
      const lib = libraryById.get(ex.exerciseId);
      const restSeconds =
        pe?.restSeconds ??
        lib?.defaultRestSeconds ??
        (pe?.rest ? parseRestSeconds(pe.rest) : DEFAULT_REST_SECONDS);
      const weightStepKg =
        pe?.weightStepKg ?? lib?.weightStepKg ?? DEFAULT_WEIGHT_STEP_KG;
      return {
        ...ex,
        index: idx,
        isSkipped: skippedSet.has(ex.programExerciseId),
        jumpSetGroup: pe?.jumpSetGroup || "",
        jumpSetOrder: (pe?.jumpSetOrder || 1) as 1 | 2,
        repRange: pe?.repRange || "8-12",
        restSeconds,
        weightStepKg,
        videoUrl: pe?.videoUrl || lib?.videoUrl,
        ptNotes: pe?.notes || lib?.notes,
      };
    });
  }, [draft, programExById, libraryById]);

  const safeIdx = Math.min(activeIndex, Math.max(0, enriched.length - 1));
  const current = enriched[safeIdx];

  // Jump-set partner if present in the protocol
  const partner = useMemo(() => {
    if (!current || !current.jumpSetGroup) return null;
    return (
      enriched.find(
        (e) =>
          e.jumpSetGroup === current.jumpSetGroup &&
          e.index !== current.index &&
          !e.isSkipped
      ) || null
    );
  }, [current, enriched]);

  // Reset manual set selection when switching exercise
  useEffect(() => {
    setSelectedSetNumber(null);
  }, [safeIdx]);

  // Helper: find next upcoming exercise/set after completing a set
  const findNextTarget = useCallback(
    (justCompletedSetNum?: number) => {
      if (!current) return null;
      const remainingInCurrent = current.sets.find(
        (s) => !s.completed && s.setNumber !== justCompletedSetNum
      );
      if (remainingInCurrent) {
        return {
          exerciseIndex: current.index,
          exerciseName: current.exerciseName,
          setNumber: remainingInCurrent.setNumber,
          weightKg: remainingInCurrent.weight,
          reps: remainingInCurrent.reps,
          sameExercise: true,
        };
      }
      if (partner) {
        const partnerSet = partner.sets.find((s) => !s.completed);
        if (partnerSet) {
          return {
            exerciseIndex: partner.index,
            exerciseName: partner.exerciseName,
            setNumber: partnerSet.setNumber,
            weightKg: partnerSet.weight,
            reps: partnerSet.reps,
            sameExercise: false,
          };
        }
      }
      const nextPending =
        enriched.find(
          (e) =>
            e.index > safeIdx &&
            !e.isSkipped &&
            e.sets.some((s) => !s.completed)
        ) ||
        enriched.find(
          (e) =>
            e.index !== safeIdx &&
            !e.isSkipped &&
            e.sets.some((s) => !s.completed)
        );
      if (nextPending) {
        const ns = nextPending.sets.find((s) => !s.completed)!;
        return {
          exerciseIndex: nextPending.index,
          exerciseName: nextPending.exerciseName,
          setNumber: ns.setNumber,
          weightKg: ns.weight,
          reps: ns.reps,
          sameExercise: false,
        };
      }
      return null;
    },
    [current, partner, enriched, safeIdx]
  );

  const handleUndo = useCallback(() => {
    if (!undoPayload) return;
    if (restLaunchTimeoutRef.current) {
      clearTimeout(restLaunchTimeoutRef.current);
      restLaunchTimeoutRef.current = null;
    }
    cancelBackgroundRestNotification();
    restoreDraftSnapshot(undoPayload.snapshot);
    setUndoPayload(null);
    setLivePr(null);
    vibrateShort();
  }, [undoPayload, restoreDraftSnapshot]);

  const handleStopRestTimer = useCallback(() => {
    cancelBackgroundRestNotification();
    setDraftRestTimer(null);
    // Advance automatically if current exercise has no uncompleted sets left
    const next = findNextTarget();
    if (next && !next.sameExercise) {
      setDraftActiveIndex(next.exerciseIndex);
    }
  }, [setDraftRestTimer, findNextTarget, setDraftActiveIndex]);

  const handleAdjustRestTimer = useCallback(
    (deltaSeconds: number) => {
      if (!draft?.restTimerEndsAt) return;
      const nextEndsAt = draft.restTimerEndsAt + deltaSeconds * 1000;
      const nextTotal = Math.max(
        draft.restTimerTotalSeconds || 90,
        Math.ceil((nextEndsAt - Date.now()) / 1000)
      );
      if (nextEndsAt <= Date.now()) {
        handleStopRestTimer();
        return;
      }
      setDraftRestTimer(nextEndsAt, nextTotal);
      const nextTarget = findNextTarget();
      const nextSummary = nextTarget
        ? `${formatWeightWithUnit(nextTarget.weightKg, unit)} × ${nextTarget.reps}`
        : "";
      scheduleBackgroundRestNotification(nextEndsAt, nextSummary);
    },
    [draft, setDraftRestTimer, handleStopRestTimer, findNextTarget, unit]
  );

  // If the rest timer expired while the app was closed/backgrounded, complete & advance cleanly
  useEffect(() => {
    if (draft?.restTimerEndsAt && draft.restTimerEndsAt <= Date.now()) {
      handleStopRestTimer();
    }
  }, [draft?.restTimerEndsAt, handleStopRestTimer]);

  if (!draft || !current) return null;

  // Determine the active set being edited/completed
  const nextUncompletedSet = current.sets.find((s) => !s.completed);
  const activeSet =
    (selectedSetNumber
      ? current.sets.find((s) => s.setNumber === selectedSetNumber)
      : null) ||
    nextUncompletedSet ||
    current.sets[current.sets.length - 1];

  const allExerciseSetsDone = !nextUncompletedSet;
  const anyWorkoutSetsPending = enriched.some(
    (e) => !e.isSkipped && e.sets.some((s) => !s.completed)
  );

  // History comparison for active set
  const hist = historyByExercise.get(current.exerciseId);
  const prevSetForIndex =
    hist?.lastSets[activeSet.setNumber - 1] ||
    hist?.lastSets[hist.lastSets.length - 1] ||
    null;

  const displayWeight = toDisplayWeight(activeSet.weight, unit);
  const displayStep = toDisplayStep(current.weightStepKg, unit);
  const weightFormatted = formatWeightValue(activeSet.weight, unit);
  const repsFormatted = String(activeSet.reps);

  const { headline: titleHeadline, detail: titleDetail } = splitExerciseTitle(
    current.exerciseName
  );
  // Hero 52px for punchy names, scales gracefully only for long PT names so thumb zone never scrolls
  const titleSizeClass =
    titleHeadline.length <= 20
      ? "text-[46px] min-[390px]:text-[52px]"
      : titleHeadline.length <= 32
      ? "text-[38px] min-[390px]:text-[44px]"
      : "text-[32px] min-[390px]:text-[36px]";

  const handleStepWeight = (direction: -1 | 1) => {
    const nextDisplay = Math.max(
      0,
      Math.round((displayWeight + direction * displayStep) * 100) / 100
    );
    const nextKg = fromDisplayWeight(nextDisplay, unit);
    updateDraftSet(current.programExerciseId, activeSet.setNumber, {
      weight: nextKg,
    });
  };

  const handleStepReps = (direction: -1 | 1) => {
    const nextReps = Math.max(0, activeSet.reps + direction);
    updateDraftSet(current.programExerciseId, activeSet.setNumber, {
      reps: nextReps,
    });
  };

  const handleCompleteSet = () => {
    unlockAudioContext();
    vibrateShort();

    if (allExerciseSetsDone && !selectedSetNumber) {
      const nextTarget = findNextTarget();
      if (nextTarget) {
        setDraftActiveIndex(nextTarget.exerciseIndex);
      } else {
        setShowFinishSheet(true);
      }
      return;
    }

    // If user selected an already completed set to re-confirm, move to next pending
    if (activeSet.completed) {
      setSelectedSetNumber(null);
      return;
    }

    // Snapshot for 5-second Undo
    const snapshotCopy: ActiveWorkoutDraft = JSON.parse(JSON.stringify(draft));
    setUndoPayload({
      snapshot: snapshotCopy,
      expiresAt: Date.now() + GHISA_MOTION.undoWindowMs,
      summary: `Serie ${activeSet.setNumber} · ${formatWeightWithUnit(
        activeSet.weight,
        unit
      )} × ${activeSet.reps}`,
    });

    // Save completed set immediately
    updateDraftSet(current.programExerciseId, activeSet.setNumber, {
      completed: true,
    });
    setSelectedSetNumber(null);

    // Check if this working set sets a new PR vs historical best
    const currentSetE1rm = activeSet.e1rm || 0;
    const prevDraftBest = Math.max(
      0,
      ...current.sets
        .filter(
          (s) =>
            s.completed &&
            !s.isWarmup &&
            s.setNumber !== activeSet.setNumber &&
            s.e1rm
        )
        .map((s) => s.e1rm || 0)
    );
    const baselineBest = Math.max(hist?.bestE1rm || 0, prevDraftBest);
    if (
      !activeSet.isWarmup &&
      currentSetE1rm > 0 &&
      baselineBest > 0 &&
      currentSetE1rm > baselineBest
    ) {
      setLivePr({
        exerciseName: titleHeadline,
        e1rmKg: currentSetE1rm,
        weightKg: activeSet.weight,
        reps: activeSet.reps,
      });
    }

    // Compute what comes next so rest timer displays accurate "Prossima: ..."
    const nextTarget = findNextTarget(activeSet.setNumber);

    // Request notification permission cleanly inside user tap (non-blocking)
    ensureNotificationPermission().catch(() => {});

    // Wait 250ms for the set progress bar fill animation, then start rest timer
    if (nextTarget) {
      const restSec = current.restSeconds || DEFAULT_REST_SECONDS;
      if (restLaunchTimeoutRef.current) {
        clearTimeout(restLaunchTimeoutRef.current);
      }
      restLaunchTimeoutRef.current = setTimeout(() => {
        restLaunchTimeoutRef.current = null;
        const endsAt = Date.now() + restSec * 1000;
        setDraftRestTimer(endsAt, restSec);
        const nextText = nextTarget.sameExercise
          ? `${formatWeightWithUnit(nextTarget.weightKg, unit)} × ${nextTarget.reps}`
          : `${splitExerciseTitle(nextTarget.exerciseName).headline} · ${formatWeightWithUnit(
              nextTarget.weightKg,
              unit
            )} × ${nextTarget.reps}`;
        scheduleBackgroundRestNotification(endsAt, nextText);
      }, GHISA_MOTION.barFillMs);
    } else {
      // Final set of the entire workout! Open finish sheet after bar fill
      if (restLaunchTimeoutRef.current) {
        clearTimeout(restLaunchTimeoutRef.current);
      }
      restLaunchTimeoutRef.current = setTimeout(() => {
        restLaunchTimeoutRef.current = null;
        setShowFinishSheet(true);
      }, GHISA_MOTION.barFillMs + 250);
    }
  };

  const restActive = Boolean(
    draft.restTimerEndsAt && draft.restTimerEndsAt > Date.now()
  );

  const upcomingTarget = findNextTarget();
  const nextRestLabel = upcomingTarget
    ? upcomingTarget.sameExercise
      ? `${formatWeightWithUnit(upcomingTarget.weightKg, unit)} × ${upcomingTarget.reps}`
      : `${splitExerciseTitle(upcomingTarget.exerciseName).headline} · ${formatWeightWithUnit(
          upcomingTarget.weightKg,
          unit
        )} × ${upcomingTarget.reps}`
    : `${formatWeightWithUnit(activeSet.weight, unit)} × ${activeSet.reps}`;

  const prBadgeText = livePr
    ? `${formatWeightWithUnit(livePr.weightKg, unit)} × ${livePr.reps}`
    : null;

  // Primary CTA copy
  let ctaLabel = "SERIE FATTA";
  if (allExerciseSetsDone && !selectedSetNumber) {
    ctaLabel = anyWorkoutSetsPending ? "PROSSIMO ESERCIZIO" : "TERMINA SESSIONE";
  } else if (activeSet.completed) {
    ctaLabel = "TORNA ALLA SERIE ATTIVA";
  }

  return (
    <div className="min-h-[100dvh] flex flex-col justify-between bg-[var(--ghisa-bg)] text-[var(--ghisa-text)] px-4 pt-safe pb-safe relative">
      {/* FLOATING NON-BLOCKING TOASTS ON ACTIVE SET (never shifts lower thumb controls) */}
      {!restActive && (undoPayload || livePr) && (
        <div className="fixed top-0 left-0 right-0 z-30 max-w-[430px] mx-auto px-4 pt-safe pointer-events-none space-y-2">
          {undoPayload && (
            <div
              role="status"
              aria-live="polite"
              className="pointer-events-auto flex items-center justify-between gap-3 px-4 py-2 rounded-[20px] bg-[var(--ghisa-surface)] border-2 border-[var(--ghisa-accent)]"
            >
              <span className="text-[14px] font-semibold text-[var(--ghisa-text)] truncate">
                Registrata: {undoPayload.summary}
              </span>
              <button
                type="button"
                onClick={handleUndo}
                className="ghisa-pressable min-h-[48px] px-3.5 rounded-[14px] bg-[var(--ghisa-accent)] text-[var(--ghisa-on-accent)] text-[14px] font-bold flex items-center gap-1.5 shrink-0 tabular-nums"
              >
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
                Annulla ({undoSecondsLeft}s)
              </button>
            </div>
          )}

          {livePr && (
            <div
              role="status"
              aria-live="assertive"
              className="pointer-events-auto animate-pr-pop px-4 py-3 rounded-[24px] bg-[var(--ghisa-accent)] text-[var(--ghisa-on-accent)] flex items-center gap-3"
            >
              <Trophy className="w-7 h-7 shrink-0" aria-hidden="true" />
              <div className="min-w-0">
                <div className="font-display text-[22px] uppercase leading-none">
                  Nuovo record!
                </div>
                <div className="text-[14px] font-semibold truncate">
                  {formatWeightWithUnit(livePr.weightKg, unit)} × {livePr.reps}{" "}
                  · 1RM {formatWeightWithUnit(livePr.e1rmKg, unit)}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* SCHERMATA 2: FULL-SCREEN WAVE REST TIMER */}
      {restActive && draft.restTimerEndsAt && (
        <WaveRestTimer
          endsAt={draft.restTimerEndsAt}
          totalSeconds={draft.restTimerTotalSeconds || current.restSeconds || DEFAULT_REST_SECONDS}
          nextLabel={nextRestLabel}
          soundEnabled={state.soundEnabled}
          onToggleSound={() => setSoundEnabled(!state.soundEnabled)}
          onAdd30={() => handleAdjustRestTimer(30)}
          onSkip={handleStopRestTimer}
          onComplete={handleStopRestTimer}
          undoSecondsLeft={undoSecondsLeft}
          onUndo={undoPayload ? handleUndo : undefined}
          prBadgeText={prBadgeText}
        />
      )}

      {/* TOP SECTION: Session meta + Exercise title + Set progress bars */}
      <div className="space-y-3">
        {/* Top bar: Scheda, Esercizio X di Y, Durata, Menu */}
        <header className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onMinimize}
            aria-label="Riduci allenamento e torna alla Home"
            className="ghisa-pressable w-12 h-12 -ml-2 rounded-full flex items-center justify-center text-[var(--ghisa-text-muted)] active:bg-[var(--ghisa-surface)]"
          >
            <ChevronLeft className="w-7 h-7" aria-hidden="true" />
          </button>

          <div className="min-w-0 flex-1 text-center">
            <div className="text-[14px] font-semibold text-[var(--ghisa-text)] truncate">
              {draft.sessionTitle}
            </div>
            <div className="text-[14px] text-[var(--ghisa-text-muted)] tabular-nums">
              Esercizio {safeIdx + 1} di {enriched.length} ·{" "}
              <span className="text-[var(--ghisa-text)] font-semibold">
                {elapsedLabel}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowMenuSheet(true)}
            aria-label="Menu opzioni esercizio e sessione"
            className="ghisa-pressable w-12 h-12 -mr-2 rounded-full bg-[var(--ghisa-surface)] border border-[var(--ghisa-border)] flex items-center justify-center text-[var(--ghisa-text)]"
          >
            <MoreVertical className="w-6 h-6" aria-hidden="true" />
          </button>
        </header>

        {/* Optional compact Jump Set pair pill (only when paired in PT program) */}
        {partner && (
          <div
            role="tablist"
            aria-label="Alterna esercizi Jump Set"
            className="grid grid-cols-2 gap-1.5 p-1 rounded-[20px] bg-[var(--ghisa-surface)] border border-[var(--ghisa-border)]"
          >
            {[current, partner]
              .sort((a, b) => a.jumpSetOrder - b.jumpSetOrder)
              .map((item) => {
                const isCur = item.index === safeIdx;
                const doneCnt = item.sets.filter((s) => s.completed).length;
                return (
                  <button
                    key={item.programExerciseId}
                    type="button"
                    role="tab"
                    aria-selected={isCur}
                    onClick={() => setDraftActiveIndex(item.index)}
                    className={`ghisa-pressable min-h-[44px] px-3 rounded-[16px] flex items-center justify-between gap-2 text-left ${
                      isCur
                        ? "bg-[var(--ghisa-accent)] text-[var(--ghisa-on-accent)]"
                        : "text-[var(--ghisa-text-muted)]"
                    }`}
                  >
                    <span className="text-[14px] font-bold truncate">
                      {item.jumpSetGroup}
                      {item.jumpSetOrder} · {item.targetMuscle}
                    </span>
                    <span className="font-display text-[18px] shrink-0">
                      {doneCnt}/{item.sets.length}
                    </span>
                  </button>
                );
              })}
          </div>
        )}

        {/* Exercise Title + Set Progress Bars + Set Subtitle */}
        <div className="space-y-2.5 pt-1">
          <div>
            <h1
              className={`font-display ${titleSizeClass} uppercase leading-[0.94] tracking-[-0.015em] text-[var(--ghisa-text)] line-clamp-2`}
            >
              {titleHeadline}
            </h1>
            {titleDetail && (
              <p className="text-[14px] text-[var(--ghisa-text-muted)] truncate mt-1">
                {titleDetail}
              </p>
            )}
          </div>

          {/* Segmented Set Progress Bars (1 per set, 250ms fill) */}
          <div
            className="grid gap-2"
            style={{
              gridTemplateColumns: `repeat(${current.sets.length}, minmax(0, 1fr))`,
            }}
            role="group"
            aria-label={`Avanzamento serie: ${
              current.sets.filter((s) => s.completed).length
            } di ${current.sets.length}`}
          >
            {current.sets.map((st) => {
              const isSelected = st.setNumber === activeSet.setNumber;
              return (
                <button
                  key={st.setNumber}
                  type="button"
                  onClick={() => setSelectedSetNumber(st.setNumber)}
                  aria-label={`Serie ${st.setNumber}${
                    st.completed ? ", completata" : isSelected ? ", attiva" : ""
                  }`}
                  className="py-2 flex items-center"
                >
                  <span
                    className={`relative block w-full h-2.5 rounded-full overflow-hidden ${
                      isSelected && !st.completed
                        ? "bg-[var(--ghisa-border-strong)] ring-2 ring-[var(--ghisa-accent)]"
                        : "bg-[var(--ghisa-border)]"
                    }`}
                  >
                    <span
                      className="animate-set-bar absolute inset-0 rounded-full bg-[var(--ghisa-accent)]"
                      style={{
                        transform: st.completed ? "scaleX(1)" : "scaleX(0)",
                      }}
                    />
                  </span>
                </button>
              );
            })}
          </div>

          {/* Subtitle: "Serie 2 di 4 · l'ultima volta 80 kg × 8" */}
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[15px] text-[var(--ghisa-text-muted)] tabular-nums">
            <span className="font-semibold text-[var(--ghisa-text)]">
              Serie {activeSet.setNumber} di {current.sets.length}
            </span>
            {activeSet.isWarmup && (
              <span className="px-2.5 py-0.5 rounded-full bg-[var(--ghisa-border)] text-[14px] font-semibold text-[var(--ghisa-accent)]">
                Riscaldamento
              </span>
            )}
            <span aria-hidden="true">·</span>
            <span>
              {prevSetForIndex
                ? `l'ultima volta ${formatWeightWithUnit(
                    prevSetForIndex.weight,
                    unit
                  )} × ${prevSetForIndex.reps}`
                : `target ${current.repRange} rip · pausa ${formatRestDurationLabel(
                    current.restSeconds
                  )}`}
            </span>
          </div>
        </div>
      </div>

      {/* LOWER THUMB ZONE: Giant Weight & Reps Cards + 112px SERIE FATTA CTA */}
      <div className="space-y-3 pt-4">
        {/* PESO CONTROL CARD */}
        <section
          aria-label="Peso"
          className="ghisa-panel px-4 py-3.5 space-y-1"
        >
          <div className="flex items-center justify-between text-[14px] font-semibold uppercase tracking-wider text-[var(--ghisa-text-muted)]">
            <span>Peso ({unit})</span>
            <span className="tabular-nums">
              Passo ±{formatItalianNumber(displayStep, 2)} {unit}
            </span>
          </div>

          <div className="flex items-center justify-between gap-2">
            <GhisaRoundStepperButton
              ariaLabel={`Riduci peso di ${formatItalianNumber(displayStep, 2)} ${unit}`}
              disabled={displayWeight <= 0}
              onStep={() => handleStepWeight(-1)}
            >
              <Minus className="w-8 h-8 stroke-[2.8]" aria-hidden="true" />
            </GhisaRoundStepperButton>

            <button
              type="button"
              onClick={() => setKeypadTarget("weight")}
              aria-label={`Peso attuale ${weightFormatted} ${unit}. Tocca per tastierino numerico`}
              className="ghisa-pressable flex-1 min-w-0 min-h-[96px] rounded-[20px] flex items-center justify-center active:bg-[var(--ghisa-bg)]"
            >
              <AnimatedHeroNumber
                numericValue={displayWeight}
                displayText={weightFormatted}
              />
            </button>

            <GhisaRoundStepperButton
              ariaLabel={`Aumenta peso di ${formatItalianNumber(displayStep, 2)} ${unit}`}
              onStep={() => handleStepWeight(1)}
            >
              <Plus className="w-8 h-8 stroke-[2.8]" aria-hidden="true" />
            </GhisaRoundStepperButton>
          </div>
        </section>

        {/* RIPETIZIONI CONTROL CARD */}
        <section
          aria-label="Ripetizioni"
          className="ghisa-panel px-4 py-3.5 space-y-1"
        >
          <div className="flex items-center justify-between text-[14px] font-semibold uppercase tracking-wider text-[var(--ghisa-text-muted)]">
            <span>Ripetizioni</span>
            <span className="tabular-nums">
              {activeSet.rpe
                ? `RPE ${formatItalianNumber(activeSet.rpe, 1)}`
                : `Target ${current.repRange}`}
            </span>
          </div>

          <div className="flex items-center justify-between gap-2">
            <GhisaRoundStepperButton
              ariaLabel="Riduci 1 ripetizione"
              disabled={activeSet.reps <= 0}
              onStep={() => handleStepReps(-1)}
            >
              <Minus className="w-8 h-8 stroke-[2.8]" aria-hidden="true" />
            </GhisaRoundStepperButton>

            <button
              type="button"
              onClick={() => setKeypadTarget("reps")}
              aria-label={`Ripetizioni attuali ${repsFormatted}. Tocca per tastierino numerico`}
              className="ghisa-pressable flex-1 min-w-0 min-h-[96px] rounded-[20px] flex items-center justify-center active:bg-[var(--ghisa-bg)]"
            >
              <AnimatedHeroNumber
                numericValue={activeSet.reps}
                displayText={repsFormatted}
              />
            </button>

            <GhisaRoundStepperButton
              ariaLabel="Aumenta 1 ripetizione"
              onStep={() => handleStepReps(1)}
            >
              <Plus className="w-8 h-8 stroke-[2.8]" aria-hidden="true" />
            </GhisaRoundStepperButton>
          </div>
        </section>

        {/* PRIMARY FULL-WIDTH CTA — 112px HIGH */}
        <div className="pt-1">
          <GhisaButton
            variant="primary"
            size="hero"
            fullWidth
            onClick={handleCompleteSet}
          >
            {ctaLabel}
          </GhisaButton>
        </div>
      </div>

      {/* CUSTOM NUMERIC KEYPAD SHEET */}
      <NumericKeypadSheet
        open={keypadTarget !== null}
        label={keypadTarget === "weight" ? `Peso (${unit})` : "Ripetizioni"}
        unit={keypadTarget === "weight" ? unit : "rip"}
        initialValue={
          keypadTarget === "weight" ? displayWeight : activeSet.reps
        }
        allowDecimal={keypadTarget === "weight"}
        onConfirm={(val) => {
          if (keypadTarget === "weight") {
            updateDraftSet(current.programExerciseId, activeSet.setNumber, {
              weight: fromDisplayWeight(val, unit),
            });
          } else if (keypadTarget === "reps") {
            updateDraftSet(current.programExerciseId, activeSet.setNumber, {
              reps: Math.max(0, Math.round(val)),
            });
          }
        }}
        onClose={() => setKeypadTarget(null)}
      />

      {/* SECONDARY MENU BOTTOM SHEET (rare actions) */}
      <BottomSheet
        open={showMenuSheet}
        title="Opzioni serie & esercizio"
        subtitle={`${current.exerciseName} · Serie ${activeSet.setNumber}/${current.sets.length}`}
        onClose={() => setShowMenuSheet(false)}
      >
        <div className="space-y-5">
          {/* Warmup toggle + RPE */}
          <div className="space-y-2.5">
            <button
              type="button"
              onClick={() =>
                updateDraftSet(current.programExerciseId, activeSet.setNumber, {
                  isWarmup: !activeSet.isWarmup,
                })
              }
              aria-pressed={Boolean(activeSet.isWarmup)}
              className={`ghisa-pressable w-full min-h-[54px] px-4 rounded-[20px] flex items-center justify-between border ${
                activeSet.isWarmup
                  ? "bg-[var(--ghisa-accent)] text-[var(--ghisa-on-accent)] border-[var(--ghisa-accent)]"
                  : "bg-[var(--ghisa-bg)] text-[var(--ghisa-text)] border-[var(--ghisa-border-strong)]"
              }`}
            >
              <span className="flex items-center gap-2.5 text-[16px] font-semibold">
                <Flame className="w-5 h-5" aria-hidden="true" />
                Serie di riscaldamento
              </span>
              <span className="text-[14px] font-bold uppercase">
                {activeSet.isWarmup ? "Attiva" : "No"}
              </span>
            </button>

            <div className="space-y-2">
              <div className="text-[14px] font-semibold text-[var(--ghisa-text-muted)]">
                RPE serie {activeSet.setNumber}
              </div>
              <div className="grid grid-cols-4 gap-2">
                {RPE_OPTIONS.map((r) => {
                  const sel = activeSet.rpe === r;
                  return (
                    <button
                      key={r}
                      type="button"
                      onClick={() =>
                        updateDraftSet(
                          current.programExerciseId,
                          activeSet.setNumber,
                          { rpe: r }
                        )
                      }
                      className={`ghisa-pressable min-h-[48px] rounded-[16px] font-display text-[22px] ${
                        sel
                          ? "bg-[var(--ghisa-accent)] text-[var(--ghisa-on-accent)]"
                          : "bg-[var(--ghisa-bg)] border border-[var(--ghisa-border-strong)] text-[var(--ghisa-text)]"
                      }`}
                    >
                      {formatItalianNumber(r, 1)}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Per-exercise weight step */}
          <div className="space-y-2">
            <div className="text-[14px] font-semibold text-[var(--ghisa-text-muted)]">
              Passo carico per questo esercizio
            </div>
            <div className="grid grid-cols-3 gap-2">
              {STEP_OPTIONS_KG.map((stepKg) => {
                const active = Math.abs(current.weightStepKg - stepKg) < 0.01;
                const disp = toDisplayStep(stepKg, unit);
                return (
                  <button
                    key={stepKg}
                    type="button"
                    onClick={() =>
                      updateExerciseDefaults(
                        current.exerciseId,
                        { weightStepKg: stepKg },
                        {
                          microcycleId: draft.microcycleId,
                          sessionId: draft.sessionId,
                          programExerciseId: current.programExerciseId,
                        }
                      )
                    }
                    className={`ghisa-pressable min-h-[48px] rounded-[16px] text-[15px] font-bold tabular-nums ${
                      active
                        ? "bg-[var(--ghisa-accent)] text-[var(--ghisa-on-accent)]"
                        : "bg-[var(--ghisa-bg)] border border-[var(--ghisa-border-strong)] text-[var(--ghisa-text)]"
                    }`}
                  >
                    ±{formatItalianNumber(disp, 2)} {unit}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Per-exercise rest duration */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-[14px] font-semibold text-[var(--ghisa-text-muted)]">
              <span className="flex items-center gap-1.5">
                <Clock className="w-4 h-4" aria-hidden="true" />
                Durata pausa esercizio
              </span>
              <span className="text-[var(--ghisa-text)] tabular-nums">
                {formatRestDurationLabel(current.restSeconds)}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {REST_PRESET_SECONDS.map((sec) => {
                const active = current.restSeconds === sec;
                return (
                  <button
                    key={sec}
                    type="button"
                    onClick={() =>
                      updateExerciseDefaults(
                        current.exerciseId,
                        { defaultRestSeconds: sec },
                        {
                          microcycleId: draft.microcycleId,
                          sessionId: draft.sessionId,
                          programExerciseId: current.programExerciseId,
                        }
                      )
                    }
                    className={`ghisa-pressable min-h-[48px] rounded-[16px] text-[15px] font-bold tabular-nums ${
                      active
                        ? "bg-[var(--ghisa-accent)] text-[var(--ghisa-on-accent)]"
                        : "bg-[var(--ghisa-bg)] border border-[var(--ghisa-border-strong)] text-[var(--ghisa-text)]"
                    }`}
                  >
                    {formatRestDurationLabel(sec)}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Add / remove set + Sound toggle */}
          <div className="grid grid-cols-2 gap-2.5">
            <GhisaButton
              variant="secondary"
              size="md"
              onClick={() => addDraftSet(current.programExerciseId)}
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              Aggiungi serie
            </GhisaButton>
            <GhisaButton
              variant="secondary"
              size="md"
              disabled={current.sets.length <= 1}
              onClick={() =>
                removeDraftSet(
                  current.programExerciseId,
                  current.sets[current.sets.length - 1].setNumber
                )
              }
            >
              <Trash2 className="w-4 h-4" aria-hidden="true" />
              Togli serie
            </GhisaButton>
          </div>

          {/* Skip / Swap / Sound */}
          <div className="space-y-2.5">
            <GhisaButton
              variant="secondary"
              size="md"
              fullWidth
              onClick={() => {
                toggleSkipDraftExercise(current.programExerciseId);
                const next = enriched.find(
                  (e) =>
                    e.index !== safeIdx &&
                    !e.isSkipped &&
                    e.sets.some((s) => !s.completed)
                );
                if (next) setDraftActiveIndex(next.index);
                setShowMenuSheet(false);
              }}
            >
              <SkipForward className="w-5 h-5" aria-hidden="true" />
              {current.isSkipped ? "Ripristina esercizio" : "Salta esercizio"}
            </GhisaButton>

            <GhisaButton
              variant="secondary"
              size="md"
              fullWidth
              onClick={() => {
                setShowMenuSheet(false);
                setShowSwapModal(true);
              }}
            >
              <ArrowLeftRight className="w-5 h-5" aria-hidden="true" />
              Sostituisci esercizio
            </GhisaButton>

            <button
              type="button"
              onClick={() => setSoundEnabled(!state.soundEnabled)}
              className="ghisa-pressable w-full min-h-[52px] px-4 rounded-[20px] bg-[var(--ghisa-bg)] border border-[var(--ghisa-border-strong)] flex items-center justify-between text-[15px] font-semibold"
            >
              <span className="flex items-center gap-2.5">
                {state.soundEnabled ? (
                  <Volume2 className="w-5 h-5 text-[var(--ghisa-accent)]" aria-hidden="true" />
                ) : (
                  <VolumeX className="w-5 h-5 text-[var(--ghisa-text-muted)]" aria-hidden="true" />
                )}
                Suono a fine pausa
              </span>
              <span className="text-[14px] font-bold uppercase text-[var(--ghisa-accent)]">
                {state.soundEnabled ? "Attivo" : "Muto"}
              </span>
            </button>
          </div>

          {/* Exercise Notes + PT guidance + Video */}
          <div className="space-y-2.5">
            <label className="flex items-center gap-1.5 text-[14px] font-semibold text-[var(--ghisa-text-muted)]">
              <StickyNote className="w-4 h-4" aria-hidden="true" />
              Note esercizio
            </label>
            <textarea
              rows={2}
              placeholder="Aggiungi una nota su assetto, dolore o sensazione..."
              value={current.note || ""}
              onChange={(e) =>
                updateDraftExerciseNote(
                  current.programExerciseId,
                  e.target.value
                )
              }
              className="w-full p-3.5 rounded-[16px] bg-[var(--ghisa-bg)] border border-[var(--ghisa-border-strong)] text-[var(--ghisa-text)] outline-none resize-none"
            />

            {current.videoUrl && (
              <a
                href={current.videoUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="ghisa-pressable w-full min-h-[52px] px-4 rounded-[20px] bg-[var(--ghisa-bg)] border border-[var(--ghisa-border-strong)] text-[15px] font-semibold text-[var(--ghisa-accent)] flex items-center justify-center gap-2"
              >
                Apri video esecuzione
                <ExternalLink className="w-4 h-4" aria-hidden="true" />
              </a>
            )}

            {current.ptNotes && (
              <div className="p-4 rounded-[20px] bg-[var(--ghisa-bg)] border border-[var(--ghisa-border)] space-y-1">
                <div className="text-[14px] font-semibold uppercase tracking-wider text-[var(--ghisa-text-muted)]">
                  Indicazioni PT
                </div>
                <p className="text-[14px] text-[var(--ghisa-text)] whitespace-pre-line leading-relaxed">
                  {current.ptNotes}
                </p>
              </div>
            )}
          </div>

          {/* Quick jump between exercises in this session */}
          <div className="space-y-2">
            <div className="flex items-center gap-1.5 text-[14px] font-semibold text-[var(--ghisa-text-muted)]">
              <ListChecks className="w-4 h-4" aria-hidden="true" />
              Esercizi della sessione
            </div>
            <div className="space-y-1.5">
              {enriched.map((ex) => {
                const doneCnt = ex.sets.filter((s) => s.completed).length;
                const isCur = ex.index === safeIdx;
                return (
                  <button
                    key={ex.programExerciseId}
                    type="button"
                    onClick={() => {
                      setDraftActiveIndex(ex.index);
                      setShowMenuSheet(false);
                    }}
                    className={`ghisa-pressable w-full min-h-[52px] px-3.5 py-2.5 rounded-[16px] flex items-center justify-between gap-2 text-left border ${
                      isCur
                        ? "bg-[var(--ghisa-accent)] text-[var(--ghisa-on-accent)] border-[var(--ghisa-accent)]"
                        : "bg-[var(--ghisa-bg)] text-[var(--ghisa-text)] border-[var(--ghisa-border)]"
                    }`}
                  >
                    <span className="text-[15px] font-semibold truncate">
                      {ex.index + 1}. {splitExerciseTitle(ex.exerciseName).headline}
                      {ex.isSkipped ? " (Saltato)" : ""}
                    </span>
                    <span className="font-display text-[20px] shrink-0">
                      {doneCnt}/{ex.sets.length}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Finish / Discard workout */}
          <div className="pt-2 border-t border-[var(--ghisa-border)] space-y-2.5">
            <GhisaButton
              variant="primary"
              size="lg"
              fullWidth
              onClick={() => {
                setShowMenuSheet(false);
                setShowFinishSheet(true);
              }}
            >
              Termina allenamento
            </GhisaButton>
            <GhisaButton
              variant="danger"
              size="md"
              fullWidth
              onClick={() => {
                if (
                  window.confirm(
                    "Vuoi scartare l'allenamento in corso senza salvarlo?"
                  )
                ) {
                  cancelBackgroundRestNotification();
                  setShowMenuSheet(false);
                  cancelDraft();
                }
              }}
            >
              Scarta sessione senza salvare
            </GhisaButton>
          </div>
        </div>
      </BottomSheet>

      {/* SWAP EXERCISE MODAL */}
      <ExerciseLibraryModal
        open={showSwapModal}
        title="Sostituisci esercizio"
        onClose={() => setShowSwapModal(false)}
        onSelect={(newEx) => {
          swapDraftExercise(current.programExerciseId, newEx);
          setShowSwapModal(false);
        }}
      />

      {/* FINISH SESSION SHEET */}
      <BottomSheet
        open={showFinishSheet}
        title="Termina allenamento"
        subtitle={`${enriched.reduce(
          (acc, e) => acc + e.sets.filter((s) => s.completed).length,
          0
        )} serie completate · ${elapsedLabel}`}
        onClose={() => setShowFinishSheet(false)}
      >
        <div className="space-y-4">
          <div className="space-y-2">
            <div className="text-[14px] font-semibold text-[var(--ghisa-text-muted)]">
              Difficoltà percepita (1 facile · 5 massima)
            </div>
            <div className="grid grid-cols-5 gap-2">
              {[1, 2, 3, 4, 5].map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDifficulty(d)}
                  className={`ghisa-pressable min-h-[52px] rounded-[16px] font-display text-[24px] ${
                    difficulty === d
                      ? "bg-[var(--ghisa-accent)] text-[var(--ghisa-on-accent)]"
                      : "bg-[var(--ghisa-bg)] border border-[var(--ghisa-border-strong)] text-[var(--ghisa-text)]"
                  }`}
                >
                  {d}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-[14px] font-semibold text-[var(--ghisa-text-muted)]">
              Sensazione generale
            </div>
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
                  className={`ghisa-pressable min-h-[52px] px-2 rounded-[16px] text-[14px] font-semibold leading-tight ${
                    outcome === o
                      ? "bg-[var(--ghisa-accent)] text-[var(--ghisa-on-accent)]"
                      : "bg-[var(--ghisa-bg)] border border-[var(--ghisa-border-strong)] text-[var(--ghisa-text)]"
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
            className="w-full p-3.5 rounded-[16px] bg-[var(--ghisa-bg)] border border-[var(--ghisa-border-strong)] text-[var(--ghisa-text)] outline-none resize-none"
          />

          <GhisaButton
            variant="primary"
            size="lg"
            fullWidth
            onClick={() => {
              cancelBackgroundRestNotification();
              setShowFinishSheet(false);
              completeWorkout({
                difficulty,
                outcome,
                notes: sessionNotes.trim() || undefined,
              });
            }}
          >
            Salva allenamento
          </GhisaButton>
        </div>
      </BottomSheet>
    </div>
  );
}
