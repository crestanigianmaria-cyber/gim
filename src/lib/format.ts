import { KG_TO_LB } from "@/lib/tokens";
import type { WeightUnit, WorkoutLog } from "@/types/app";

/**
 * Formats numbers using Italian decimal comma (e.g. 82,5) and thousands separator when needed.
 */
export function formatItalianNumber(
  value: number,
  maxDecimals = 1,
  useGrouping = false
): string {
  if (!Number.isFinite(value)) return "0";
  const rounded =
    maxDecimals === 0
      ? Math.round(value)
      : Math.round(value * Math.pow(10, maxDecimals)) /
        Math.pow(10, maxDecimals);
  return new Intl.NumberFormat("it-IT", {
    minimumFractionDigits: 0,
    maximumFractionDigits: maxDecimals,
    useGrouping,
  }).format(rounded);
}

/**
 * Converts internal kg weight to user display unit (kg or lb).
 */
export function toDisplayWeight(kg: number, unit: WeightUnit): number {
  if (!Number.isFinite(kg) || kg <= 0) return 0;
  if (unit === "kg") return Math.round(kg * 100) / 100;
  // In lb mode, round to nearest 0.5 lb for clean plate increments
  return Math.round(kg * KG_TO_LB * 2) / 2;
}

/**
 * Converts a user-entered display weight (kg or lb) back to internal kg storage.
 */
export function fromDisplayWeight(displayVal: number, unit: WeightUnit): number {
  if (!Number.isFinite(displayVal) || displayVal <= 0) return 0;
  if (unit === "kg") return Math.round(displayVal * 100) / 100;
  return Math.round((displayVal / KG_TO_LB) * 100) / 100;
}

/**
 * Converts a kg step (e.g. 2.5 kg) into a clean display step (2.5 kg or 5 lb).
 */
export function toDisplayStep(stepKg: number, unit: WeightUnit): number {
  const safe = stepKg > 0 ? stepKg : 2.5;
  if (unit === "kg") return safe;
  if (Math.abs(safe - 2.5) < 0.01) return 5;
  if (Math.abs(safe - 1.25) < 0.01) return 2.5;
  if (Math.abs(safe - 5) < 0.01) return 10;
  return Math.max(0.5, Math.round(safe * KG_TO_LB * 2) / 2);
}

export function formatWeightValue(kg: number, unit: WeightUnit): string {
  const display = toDisplayWeight(kg, unit);
  return formatItalianNumber(display, display % 1 === 0 ? 0 : 2, false);
}

export function formatWeightWithUnit(kg: number, unit: WeightUnit): string {
  return `${formatWeightValue(kg, unit)} ${unit}`;
}

export function formatVolume(tonnageKg: number, unit: WeightUnit): string {
  const val = unit === "kg" ? tonnageKg : tonnageKg * KG_TO_LB;
  return `${formatItalianNumber(Math.round(val), 0, true)} ${unit}`;
}

export function formatClockMMSS(totalSeconds: number): string {
  const safe = Math.max(0, Math.ceil(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = String(safe % 60).padStart(2, "0");
  return `${mins}:${secs}`;
}

export function formatSessionElapsed(startedAtIso: string, nowMs = Date.now()): string {
  const startMs = Date.parse(startedAtIso) || nowMs;
  const elapsedSec = Math.max(0, Math.floor((nowMs - startMs) / 1000));
  const hrs = Math.floor(elapsedSec / 3600);
  const mins = Math.floor((elapsedSec % 3600) / 60);
  const secs = elapsedSec % 60;
  if (hrs > 0) {
    return `${hrs}h ${String(mins).padStart(2, "0")}m`;
  }
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function formatRestDurationLabel(seconds: number): string {
  const safe = Math.max(15, Math.round(seconds));
  const mins = Math.floor(safe / 60);
  const rem = safe % 60;
  if (mins === 0) return `${rem} s`;
  if (rem === 0) return `${mins} min`;
  return `${mins}:${String(rem).padStart(2, "0")}`;
}

export function formatDateShortIt(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return dt.toLocaleDateString("it-IT", {
    day: "numeric",
    month: "short",
  });
}

export function formatDateLongIt(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return dt.toLocaleDateString("it-IT", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
}

export type ExerciseRecordItem = {
  exerciseId: string;
  exerciseName: string;
  weightKg: number;
  reps: number;
  e1rmKg: number;
  prevBestE1rmKg: number | null;
  completedAt: string;
};

/**
 * Finds all new personal records achieved in `targetLog` compared to earlier `workoutLogs`.
 */
export function computeSessionPRs(
  targetLog: WorkoutLog,
  allLogs: WorkoutLog[]
): ExerciseRecordItem[] {
  const targetTime = Date.parse(targetLog.completedAt) || Date.now();
  const prevBestByExercise = new Map<string, number>();

  for (const w of allLogs) {
    if (w.id === targetLog.id) continue;
    const t = Date.parse(w.completedAt) || 0;
    if (t >= targetTime) continue;
    for (const ex of w.exercises) {
      for (const s of ex.sets) {
        if (!s.completed || s.isWarmup || !s.e1rm) continue;
        const cur = prevBestByExercise.get(ex.exerciseId) || 0;
        if (s.e1rm > cur) prevBestByExercise.set(ex.exerciseId, s.e1rm);
      }
    }
  }

  const prs: ExerciseRecordItem[] = [];
  for (const ex of targetLog.exercises) {
    let bestSet: { weight: number; reps: number; e1rm: number } | null = null;
    for (const s of ex.sets) {
      if (!s.completed || s.isWarmup || !s.e1rm || s.weight <= 0) continue;
      if (!bestSet || s.e1rm > bestSet.e1rm) {
        bestSet = { weight: s.weight, reps: s.reps, e1rm: s.e1rm };
      }
    }
    if (!bestSet) continue;
    const prev = prevBestByExercise.get(ex.exerciseId) ?? null;
    if (prev !== null && bestSet.e1rm > prev) {
      prs.push({
        exerciseId: ex.exerciseId,
        exerciseName: ex.exerciseName,
        weightKg: bestSet.weight,
        reps: bestSet.reps,
        e1rmKg: bestSet.e1rm,
        prevBestE1rmKg: prev,
        completedAt: targetLog.completedAt,
      });
    }
  }
  return prs;
}

/**
 * Finds the most recent PR (or best logged lift if only 1 workout exists).
 */
export function findLatestRecord(allLogs: WorkoutLog[]): ExerciseRecordItem | null {
  if (allLogs.length === 0) return null;
  const chrono = [...allLogs].sort(
    (a, b) => Date.parse(a.completedAt) - Date.parse(b.completedAt)
  );
  const runningBest = new Map<string, number>();
  let latestPr: ExerciseRecordItem | null = null;
  let fallbackBest: ExerciseRecordItem | null = null;

  for (const w of chrono) {
    for (const ex of w.exercises) {
      for (const s of ex.sets) {
        if (!s.completed || s.isWarmup || !s.e1rm || s.weight <= 0) continue;
        const prev = runningBest.get(ex.exerciseId);
        if (prev !== undefined && s.e1rm > prev) {
          runningBest.set(ex.exerciseId, s.e1rm);
          latestPr = {
            exerciseId: ex.exerciseId,
            exerciseName: ex.exerciseName,
            weightKg: s.weight,
            reps: s.reps,
            e1rmKg: s.e1rm,
            prevBestE1rmKg: prev,
            completedAt: w.completedAt,
          };
        } else if (prev === undefined) {
          runningBest.set(ex.exerciseId, s.e1rm);
          if (!fallbackBest || s.e1rm > fallbackBest.e1rmKg) {
            fallbackBest = {
              exerciseId: ex.exerciseId,
              exerciseName: ex.exerciseName,
              weightKg: s.weight,
              reps: s.reps,
              e1rmKg: s.e1rm,
              prevBestE1rmKg: null,
              completedAt: w.completedAt,
            };
          }
        }
      }
    }
  }
  return latestPr || fallbackBest;
}

/**
 * Finds the previous comparable session (same sessionId or title, else chronologically prior workout).
 */
export function findPreviousComparableWorkout(
  targetLog: WorkoutLog,
  allLogs: WorkoutLog[]
): WorkoutLog | null {
  const targetTime = Date.parse(targetLog.completedAt) || Date.now();
  const earlier = allLogs
    .filter((w) => w.id !== targetLog.id && (Date.parse(w.completedAt) || 0) < targetTime)
    .sort((a, b) => Date.parse(b.completedAt) - Date.parse(a.completedAt));

  return (
    earlier.find(
      (w) =>
        w.sessionId === targetLog.sessionId ||
        w.sessionTitle === targetLog.sessionTitle
    ) ||
    earlier[0] ||
    null
  );
}

/**
 * Splits overly long PT exercise names into a punchy primary headline and technical subtitle
 * while keeping standard names intact.
 */
export function splitExerciseTitle(fullName: string): {
  headline: string;
  detail: string | null;
} {
  const trimmed = fullName.trim();
  if (trimmed.length <= 34) {
    return { headline: trimmed, detail: null };
  }
  const commaIdx = trimmed.indexOf(", ");
  if (commaIdx >= 8 && commaIdx <= 42) {
    return {
      headline: trimmed.slice(0, commaIdx),
      detail: trimmed.slice(commaIdx + 2),
    };
  }
  const dotIdx = trimmed.indexOf(". ");
  if (dotIdx >= 10 && dotIdx <= 54) {
    return {
      headline: trimmed.slice(0, dotIdx),
      detail: trimmed.slice(dotIdx + 2),
    };
  }
  const dashIdx = trimmed.indexOf(" - ");
  if (dashIdx >= 8 && dashIdx <= 44) {
    return {
      headline: trimmed.slice(0, dashIdx),
      detail: trimmed.slice(dashIdx + 3),
    };
  }
  return { headline: trimmed, detail: null };
}
