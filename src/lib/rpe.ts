import type { ProgramMicrocycle, ProgramSession, RpeTable } from "@/types/app";

/**
 * Matches Excel's MROUND(x, step) for positive numbers.
 */
export function mround(value: number, step = 2.5): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  return Math.round(value / step) * step;
}

/**
 * Computes estimated 1RM using the PT's RPE table from Parco Esercizi,
 * rounded to nearest 2.5 kg just like Excel (`MROUND(load/VLOOKUP(...), 2.5)`).
 * Interpolates RPE 9.5 cleanly between 9 and 10, and falls back to RPE-adjusted Epley
 * when reps > 12 or RPE is outside the table.
 */
export function calculateE1RM(
  loadKg: number,
  reps: number,
  rpe: number | null | undefined,
  rpeTable: RpeTable
): number | null {
  if (
    !Number.isFinite(loadKg) ||
    loadKg <= 0 ||
    !Number.isFinite(reps) ||
    reps <= 0
  ) {
    return null;
  }

  const cleanReps = Math.round(reps);
  const effectiveRpe = rpe && rpe >= 5 && rpe <= 10 ? rpe : 8.5;

  const rpeKey = String(effectiveRpe);
  const row = rpeTable[rpeKey] || rpeTable[effectiveRpe.toFixed(1)];

  if (row && cleanReps >= 1 && cleanReps <= 12) {
    const pct = row[String(cleanReps)];
    if (pct && pct > 0) {
      return mround(loadKg / pct, 2.5);
    }
  }

  // Linear interpolation for half-step RPE not explicitly in table (e.g. 9.5 between 9 and 10)
  if (cleanReps >= 1 && cleanReps <= 12) {
    const lowKey = String(Math.floor(effectiveRpe));
    const highKey = String(Math.ceil(effectiveRpe));
    const lowPct = rpeTable[lowKey]?.[String(cleanReps)];
    const highPct = rpeTable[highKey]?.[String(cleanReps)];
    if (lowPct && highPct && lowKey !== highKey) {
      const t = effectiveRpe - Math.floor(effectiveRpe);
      const interp = lowPct + (highPct - lowPct) * t;
      if (interp > 0) return mround(loadKg / interp, 2.5);
    }
  }

  // Fallback: RPE-adjusted Epley (effective reps = reps + (10 - RPE))
  const rir = Math.max(0, 10 - effectiveRpe);
  const effReps = cleanReps + rir;
  if (effReps <= 1) return mround(loadKg, 2.5);
  return mround(loadKg * (1 + effReps / 30), 2.5);
}

/**
 * Parses PT rest strings like "1,5-3 minuti" or "3-5 minuti" into sensible timer defaults (seconds).
 */
export function parseRestSeconds(restStr: string): number {
  const s = (restStr || "").toLowerCase().trim();
  if (!s) return 90;
  if (s.includes("3-5") || s.includes("3 - 5")) return 180;
  if (s.includes("1,5-3") || s.includes("1.5-3")) return 120;
  if (s.includes("1-2")) return 90;
  if (s.includes("90")) return 90;
  if (s.includes("60") || s.includes("1 min")) return 60;
  const match = s.match(/(\d+(?:[.,]\d+)?)/);
  if (match) {
    const num = Number(match[1].replace(",", "."));
    if (Number.isFinite(num) && num > 0) {
      if (s.includes("sec") || s.includes("s")) {
        return num <= 10 && s.includes("min") ? Math.round(num * 60) : Math.round(num);
      }
      return num <= 10 ? Math.round(num * 60) : Math.round(num);
    }
  }
  return 90;
}

export function calculateSessionSetsCount(session: ProgramSession): number {
  return session.exercises.reduce((acc, ex) => acc + (ex.sets || 0), 0);
}

export function calculateWeeklyVolume(
  microcycle: ProgramMicrocycle
): Array<{ muscle: string; sets: number }> {
  const map = new Map<string, number>();
  for (const session of microcycle.sessions) {
    for (const ex of session.exercises) {
      const m = ex.targetMuscle || "Altro";
      map.set(m, (map.get(m) || 0) + (ex.sets || 0));
    }
  }
  return Array.from(map.entries())
    .map(([muscle, sets]) => ({ muscle, sets }))
    .sort((a, b) => b.sets - a.sets);
}

export function groupExercisesByJumpSet<
  T extends { jumpSetGroup: string; jumpSetOrder: 1 | 2 }
>(items: T[]): Array<{ group: string; items: T[] }> {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const g = item.jumpSetGroup || "A";
    const list = groups.get(g) || [];
    list.push(item);
    groups.set(g, list);
  }
  return Array.from(groups.entries()).map(([group, list]) => ({
    group,
    items: list.sort((a, b) => a.jumpSetOrder - b.jumpSetOrder),
  }));
}

export function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function isWeekendDay(dateIso = getTodayIso()): boolean {
  const [y, m, d] = dateIso.split("-").map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  const dow = dt.getDay(); // 0=Sun, 5=Fri, 6=Sat (4 weekday Lun-Gio, 3 weekend Ven-Dom)
  return dow === 5 || dow === 6 || dow === 0;
}
