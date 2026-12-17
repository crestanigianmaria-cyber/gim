"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import seedProtocol from "@/data/seed-protocol.json";
import {
  CHEF_RECIPES,
  createDefaultWeeklyChefPlan,
  generateWeeklyChefPlan,
  pickAlternativeRecipe,
} from "@/data/chef-recipes";
import {
  calculateE1RM,
  getTodayIso,
  isWeekendDay,
} from "@/lib/rpe";
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase";
import type {
  ActiveWorkoutDraft,
  AppState,
  ChefCategory,
  ChefRecipe,
  DayKey,
  Exercise,
  MacroDayLog,
  MacroEntry,
  MacroProfileId,
  MacroTargetProfile,
  ProgramExercise,
  ProgramSession,
  SetLog,
  ThemeMode,
  WeightUnit,
  WorkoutLog,
} from "@/types/app";

const STORAGE_KEY = "gfit_app_state_v1";
const SEED_EPOCH = "1970-01-01T00:00:00.000Z";
const CURRENT_SCHEMA_VERSION = 2;

export type SyncStatus =
  | "local"
  | "auth_needed"
  | "syncing"
  | "synced"
  | "offline";

function createInitialState(): AppState {
  const seed = seedProtocol as unknown as {
    athlete: Omit<AppState["athlete"], "householdSize">;
    ptRules: string[];
    macroProfiles: Record<MacroProfileId, MacroTargetProfile>;
    supplements: AppState["supplements"];
    rpeTable: AppState["rpeTable"];
    exercises: AppState["exercises"];
    microcycles: AppState["microcycles"];
  };

  return {
    version: CURRENT_SCHEMA_VERSION,
    // Epoch 0 so a fresh device never overwrites an existing Supabase cloud record!
    updatedAt: SEED_EPOCH,
    theme: "dark",
    unit: "kg",
    soundEnabled: true,
    activeMicrocycleId: seed.microcycles[0]?.id || "week-1",
    athlete: {
      ...seed.athlete,
      householdSize: 5,
    },
    ptRules: seed.ptRules,
    macroProfiles: seed.macroProfiles,
    supplements: seed.supplements,
    rpeTable: seed.rpeTable,
    exercises: seed.exercises,
    microcycles: seed.microcycles,
    workoutLogs: [],
    activeDraft: null,
    macroDays: {},
    customRecipes: [],
    chefPlan: createDefaultWeeklyChefPlan(),
    weighIns: [],
  };
}

/**
 * Non-destructive migration (v1 -> v2):
 * Preserves STORAGE_KEY ("gfit_app_state_v1") and all existing workoutLogs, microcycles,
 * activeDraft, macroDays, chefPlan, customRecipes, and weighIns while backfilling
 * new optional preferences (unit, soundEnabled, activeDraft timer fields).
 */
function mergeHydratedState(raw: Partial<AppState> | null): AppState {
  const base = createInitialState();
  if (!raw || typeof raw !== "object") return base;

  const migratedDraft: ActiveWorkoutDraft | null = raw.activeDraft
    ? {
        ...raw.activeDraft,
        activeExerciseIndex:
          typeof raw.activeDraft.activeExerciseIndex === "number"
            ? raw.activeDraft.activeExerciseIndex
            : 0,
        restTimerEndsAt: raw.activeDraft.restTimerEndsAt ?? null,
        restTimerTotalSeconds: raw.activeDraft.restTimerTotalSeconds ?? 90,
        skippedExerciseIds: Array.isArray(raw.activeDraft.skippedExerciseIds)
          ? raw.activeDraft.skippedExerciseIds
          : [],
      }
    : null;

  return {
    ...base,
    ...raw,
    version: CURRENT_SCHEMA_VERSION,
    theme: "dark",
    unit: raw.unit === "lb" ? "lb" : "kg",
    soundEnabled:
      typeof raw.soundEnabled === "boolean" ? raw.soundEnabled : true,
    updatedAt: raw.updatedAt || SEED_EPOCH,
    athlete: {
      ...base.athlete,
      ...(raw.athlete || {}),
      householdSize: raw.athlete?.householdSize || 5,
    },
    macroProfiles: {
      ...base.macroProfiles,
      ...(raw.macroProfiles || {}),
    },
    exercises:
      Array.isArray(raw.exercises) && raw.exercises.length > 0
        ? raw.exercises
        : base.exercises,
    microcycles:
      Array.isArray(raw.microcycles) && raw.microcycles.length > 0
        ? raw.microcycles
        : base.microcycles,
    workoutLogs: Array.isArray(raw.workoutLogs) ? raw.workoutLogs : [],
    activeDraft: migratedDraft,
    macroDays: raw.macroDays || {},
    customRecipes: Array.isArray(raw.customRecipes) ? raw.customRecipes : [],
    chefPlan: raw.chefPlan || base.chefPlan,
    weighIns: Array.isArray(raw.weighIns) ? raw.weighIns : [],
  };
}

type AppContextValue = {
  state: AppState;
  mounted: boolean;
  resolvedTheme: "light" | "dark";
  allRecipes: ChefRecipe[];
  syncStatus: SyncStatus;
  syncError: string | null;
  lastSyncedAt: string | null;
  userEmail: string | null;
  supabaseEnabled: boolean;
  lastCompletedWorkout: WorkoutLog | null;
  dismissCompletedSummary: () => void;
  setTheme: (theme: ThemeMode) => void;
  setUnit: (unit: WeightUnit) => void;
  setSoundEnabled: (enabled: boolean) => void;
  setActiveMicrocycle: (microcycleId: string) => void;
  startWorkout: (microcycleId: string, session: ProgramSession) => void;
  updateDraftSet: (
    programExerciseId: string,
    setNumber: number,
    patch: Partial<SetLog>
  ) => void;
  addDraftSet: (programExerciseId: string) => void;
  removeDraftSet: (programExerciseId: string, setNumber: number) => void;
  updateDraftExerciseNote: (programExerciseId: string, note: string) => void;
  swapDraftExercise: (programExerciseId: string, newExercise: Exercise) => void;
  setDraftRestTimer: (endsAt: number | null, totalSeconds?: number) => void;
  setDraftActiveIndex: (index: number) => void;
  toggleSkipDraftExercise: (programExerciseId: string) => void;
  restoreDraftSnapshot: (snapshot: ActiveWorkoutDraft) => void;
  cancelDraft: () => void;
  completeWorkout: (meta?: {
    difficulty?: number;
    outcome?: WorkoutLog["outcome"];
    notes?: string;
  }) => WorkoutLog | null;
  updateWorkoutLog: (
    logId: string,
    updater: (prev: WorkoutLog) => WorkoutLog
  ) => void;
  deleteWorkoutLog: (logId: string) => void;
  updateProgramExercise: (
    microcycleId: string,
    sessionId: string,
    programExerciseId: string,
    patch: Partial<ProgramExercise>
  ) => void;
  updateExerciseDefaults: (
    exerciseId: string,
    patch: { defaultRestSeconds?: number; weightStepKg?: number },
    programContext?: {
      microcycleId: string;
      sessionId: string;
      programExerciseId: string;
    }
  ) => void;
  addExerciseToSession: (
    microcycleId: string,
    sessionId: string,
    exercise: Exercise,
    jumpSetGroup?: string
  ) => void;
  removeExerciseFromSession: (
    microcycleId: string,
    sessionId: string,
    programExerciseId: string
  ) => void;
  reorderSessionExercises: (
    microcycleId: string,
    sessionId: string,
    fromIndex: number,
    toIndex: number
  ) => void;
  createProgramSession: (microcycleId: string, title: string) => ProgramSession;
  renameProgramSession: (
    microcycleId: string,
    sessionId: string,
    title: string
  ) => void;
  deleteProgramSession: (microcycleId: string, sessionId: string) => void;
  addCustomExercise: (ex: Omit<Exercise, "id" | "isCustom">) => Exercise;
  getMacroDay: (date?: string) => MacroDayLog;
  setDayMacroProfile: (date: string, profileId: MacroProfileId) => void;
  addMacroEntry: (
    entry: Omit<MacroEntry, "id" | "createdAt">,
    date?: string
  ) => void;
  removeMacroEntry: (entryId: string, date?: string) => void;
  toggleSupplement: (supId: string, date?: string) => void;
  updateMacroProfiles: (
    profiles: Record<MacroProfileId, MacroTargetProfile>
  ) => void;
  regenerateChefPlan: (
    filter?: ChefCategory | "veloce" | "alto_proteico"
  ) => void;
  swapChefMeal: (day: DayKey, meal: "pranzo" | "cena") => void;
  toggleShoppingItem: (key: string) => void;
  addCustomRecipe: (recipe: Omit<ChefRecipe, "id" | "isCustom">) => ChefRecipe;
  addWeighIn: (weightKg: number, note?: string) => void;
  updateHouseholdSize: (size: number) => void;
  signInWithPassword: (email: string, password: string) => Promise<string | null>;
  signUpWithPassword: (email: string, password: string) => Promise<string | null>;
  signOut: () => Promise<void>;
  forceSyncNow: () => Promise<void>;
  exportBackupJson: () => string;
  importBackupJson: (jsonText: string) => boolean;
};

const AppContext = createContext<AppContextValue | null>(null);

export function AppStoreProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AppState>(() => createInitialState());
  const [mounted, setMounted] = useState(false);
  const [systemDark, setSystemDark] = useState(false);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>(
    isSupabaseConfigured() ? "auth_needed" : "local"
  );
  const [syncError, setSyncError] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [lastCompletedWorkout, setLastCompletedWorkout] =
    useState<WorkoutLog | null>(null);

  const stateRef = useRef<AppState>(state);
  stateRef.current = state;

  const cloudHydratedRef = useRef<boolean>(false);
  const skipNextPushRef = useRef<boolean>(false);
  const pushTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const supabaseEnabled = isSupabaseConfigured();

  // Hydrate from localStorage on mount
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<AppState>;
        const hydrated = mergeHydratedState(parsed);
        stateRef.current = hydrated;
        setState(hydrated);
      }
    } catch {
      // ignore corrupted storage
    }

    const mq = window.matchMedia?.("(prefers-color-scheme: dark)");
    if (mq) {
      setSystemDark(mq.matches);
      const handler = (e: MediaQueryListEvent) => setSystemDark(e.matches);
      mq.addEventListener("change", handler);
      setMounted(true);
      return () => mq.removeEventListener("change", handler);
    }
    setMounted(true);
  }, []);

  const resolvedTheme: "light" | "dark" = systemDark ? "dark" : "dark";

  // Apply theme attribute to <html>
  useEffect(() => {
    if (!mounted) return;
    document.documentElement.setAttribute("data-theme", "dark");
    try {
      localStorage.setItem("gfit_theme_cache", "dark");
    } catch {
      // ignore
    }
  }, [mounted, resolvedTheme, state.theme]);

  // Persist to localStorage
  useEffect(() => {
    if (!mounted) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore quota errors
    }
  }, [mounted, state]);

  const pushToCloud = useCallback(
    async (nextState: AppState, uid: string) => {
      const sb = getSupabaseClient();
      if (!sb) return;
      setSyncStatus("syncing");
      setSyncError(null);
      try {
        const stamp =
          nextState.updatedAt === SEED_EPOCH
            ? new Date().toISOString()
            : nextState.updatedAt;

        const { error } = await sb.from("user_app_state").upsert(
          {
            user_id: uid,
            state: { ...nextState, updatedAt: stamp },
            updated_at: stamp,
          },
          { onConflict: "user_id" }
        );
        if (error) throw error;

        // Also sync today's normalized macro_days row if entries exist
        const today = getTodayIso();
        const todayMacro = nextState.macroDays[today];
        if (todayMacro) {
          const totals = todayMacro.entries.reduce(
            (acc, e) => ({
              protein: acc.protein + e.protein,
              carbs: acc.carbs + e.carbs,
              fat: acc.fat + e.fat,
              kcal: acc.kcal + e.kcal,
            }),
            { protein: 0, carbs: 0, fat: 0, kcal: 0 }
          );
          await sb.from("macro_days").upsert(
            {
              user_id: uid,
              date: today,
              profile_id: todayMacro.profileId,
              protein: totals.protein,
              carbs: totals.carbs,
              fat: totals.fat,
              kcal: totals.kcal,
              payload: todayMacro,
              updated_at: stamp,
            },
            { onConflict: "user_id,date" }
          );
        }

        setSyncStatus("synced");
        setLastSyncedAt(new Date().toISOString());
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : "Errore connessione Supabase";
        setSyncError(msg);
        setSyncStatus("offline");
      }
    },
    []
  );

  const pullCloudState = useCallback(
    async (uid: string) => {
      const sb = getSupabaseClient();
      if (!sb) return;
      cloudHydratedRef.current = false;
      setSyncStatus("syncing");
      setSyncError(null);
      try {
        const { data, error } = await sb
          .from("user_app_state")
          .select("state, updated_at")
          .eq("user_id", uid)
          .maybeSingle();

        if (error) throw error;

        if (data?.state) {
          const cloudState = data.state as Partial<AppState>;
          const cloudTime = Date.parse(
            cloudState.updatedAt || data.updated_at || SEED_EPOCH
          );
          const localTime = Date.parse(stateRef.current.updatedAt || SEED_EPOCH);

          if (cloudTime >= localTime) {
            const merged = mergeHydratedState({
              ...cloudState,
              updatedAt: cloudState.updatedAt || data.updated_at || new Date().toISOString(),
            });
            skipNextPushRef.current = true;
            stateRef.current = merged;
            setState(merged);
            cloudHydratedRef.current = true;
            setSyncStatus("synced");
            setLastSyncedAt(new Date().toISOString());
            return;
          }
          // Local is genuinely newer -> push local up to cloud
          cloudHydratedRef.current = true;
          await pushToCloud(stateRef.current, uid);
          return;
        }

        // First-ever cloud login for this user: initialize cloud record
        cloudHydratedRef.current = true;
        await pushToCloud(stateRef.current, uid);
      } catch (err) {
        cloudHydratedRef.current = true;
        const msg =
          err instanceof Error ? err.message : "Impossibile leggere dal cloud";
        setSyncError(msg);
        setSyncStatus("offline");
      }
    },
    [pushToCloud]
  );

  // Supabase auth session listener
  useEffect(() => {
    const sb = getSupabaseClient();
    if (!sb) {
      setSyncStatus("local");
      return;
    }

    sb.auth.getSession().then(({ data }) => {
      const user = data.session?.user;
      if (user) {
        setUserId(user.id);
        setUserEmail(user.email || null);
        pullCloudState(user.id);
      } else {
        setUserId(null);
        setUserEmail(null);
        cloudHydratedRef.current = false;
        setSyncStatus("auth_needed");
      }
    });

    const { data: sub } = sb.auth.onAuthStateChange((_event, session) => {
      const user = session?.user;
      if (user) {
        setUserId(user.id);
        setUserEmail(user.email || null);
        pullCloudState(user.id);
      } else {
        setUserId(null);
        setUserEmail(null);
        cloudHydratedRef.current = false;
        setSyncStatus("auth_needed");
      }
    });

    return () => {
      sub.subscription.unsubscribe();
    };
  }, [pullCloudState]);

  // Debounced cloud sync on user mutations only (never before initial cloud pull)
  useEffect(() => {
    if (!mounted || !userId || !supabaseEnabled) return;
    if (!cloudHydratedRef.current) return;
    if (skipNextPushRef.current) {
      skipNextPushRef.current = false;
      return;
    }
    if (state.updatedAt === SEED_EPOCH) return;

    if (pushTimerRef.current) clearTimeout(pushTimerRef.current);
    pushTimerRef.current = setTimeout(() => {
      pushToCloud(state, userId);
    }, 1200);
    return () => {
      if (pushTimerRef.current) clearTimeout(pushTimerRef.current);
    };
  }, [mounted, state, userId, supabaseEnabled, pushToCloud]);

  const commit = useCallback((updater: (prev: AppState) => AppState) => {
    setState((prev) => {
      const next = updater(prev);
      const stamped: AppState = {
        ...next,
        updatedAt: new Date().toISOString(),
      };
      stateRef.current = stamped;
      // Save immediately to localStorage so every completed set & timer timestamp survives instant close
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(stamped));
      } catch {
        // ignore quota errors
      }
      return stamped;
    });
  }, []);

  const allRecipes = useMemo(
    () => [...state.customRecipes, ...CHEF_RECIPES],
    [state.customRecipes]
  );

  const dismissCompletedSummary = useCallback(() => {
    setLastCompletedWorkout(null);
  }, []);

  const setTheme = useCallback(
    (theme: ThemeMode) => commit((s) => ({ ...s, theme })),
    [commit]
  );

  const setUnit = useCallback(
    (unit: WeightUnit) => commit((s) => ({ ...s, unit })),
    [commit]
  );

  const setSoundEnabled = useCallback(
    (soundEnabled: boolean) => commit((s) => ({ ...s, soundEnabled })),
    [commit]
  );

  const setActiveMicrocycle = useCallback(
    (activeMicrocycleId: string) =>
      commit((s) => ({ ...s, activeMicrocycleId })),
    [commit]
  );

  const startWorkout = useCallback(
    (microcycleId: string, session: ProgramSession) => {
      setLastCompletedWorkout(null);
      commit((s) => {
        const mc = s.microcycles.find((m) => m.id === microcycleId);
        const lastLogByExercise = new Map<string, SetLog[]>();
        for (const wLog of s.workoutLogs) {
          for (const ex of wLog.exercises) {
            const workingDone = ex.sets.filter((st) => st.completed && !st.isWarmup);
            const fallbackDone = ex.sets.filter((st) => st.completed);
            const pick = workingDone.length > 0 ? workingDone : fallbackDone;
            if (!lastLogByExercise.has(ex.exerciseId) && pick.length > 0) {
              lastLogByExercise.set(ex.exerciseId, pick);
            }
          }
        }

        const draft: ActiveWorkoutDraft = {
          microcycleId,
          microcycleLabel: mc?.label || "Allenamento",
          sessionId: session.id,
          sessionTitle: session.title,
          startedAt: new Date().toISOString(),
          activeExerciseIndex: 0,
          restTimerEndsAt: null,
          restTimerTotalSeconds: 90,
          skippedExerciseIds: [],
          exercises: session.exercises.map((pe) => {
            const prevSets = lastLogByExercise.get(pe.exerciseId);
            const defaultReps = parseInt(pe.repRange, 10) || 8;
            const sets: SetLog[] = Array.from({ length: pe.sets || 3 }, (_, idx) => {
              const prev = prevSets?.[idx] || prevSets?.[prevSets.length - 1];
              // Pre-fill from last completed session first so normal sets take 1 tap
              const weight =
                prev && prev.weight > 0
                  ? prev.weight
                  : pe.targetLoad || 0;
              const reps = prev?.reps || defaultReps;
              const rpe = prev?.rpe ?? pe.targetRpe ?? 8.5;
              return {
                setNumber: idx + 1,
                weight,
                reps,
                rpe,
                e1rm: calculateE1RM(weight, reps, rpe, s.rpeTable),
                completed: false,
                isWarmup: false,
              };
            });
            return {
              programExerciseId: pe.id,
              exerciseId: pe.exerciseId,
              exerciseName: pe.exerciseName,
              targetMuscle: pe.targetMuscle,
              sets,
            };
          }),
        };

        return { ...s, activeDraft: draft };
      });
    },
    [commit]
  );

  const updateDraftSet = useCallback(
    (programExerciseId: string, setNumber: number, patch: Partial<SetLog>) => {
      commit((s) => {
        if (!s.activeDraft) return s;
        return {
          ...s,
          activeDraft: {
            ...s.activeDraft,
            exercises: s.activeDraft.exercises.map((ex) => {
              if (ex.programExerciseId !== programExerciseId) return ex;
              return {
                ...ex,
                sets: ex.sets.map((st) => {
                  if (st.setNumber !== setNumber) return st;
                  const merged = { ...st, ...patch };
                  merged.e1rm = calculateE1RM(
                    merged.weight,
                    merged.reps,
                    merged.rpe,
                    s.rpeTable
                  );
                  return merged;
                }),
              };
            }),
          },
        };
      });
    },
    [commit]
  );

  const addDraftSet = useCallback(
    (programExerciseId: string) => {
      commit((s) => {
        if (!s.activeDraft) return s;
        return {
          ...s,
          activeDraft: {
            ...s.activeDraft,
            exercises: s.activeDraft.exercises.map((ex) => {
              if (ex.programExerciseId !== programExerciseId) return ex;
              const last = ex.sets[ex.sets.length - 1];
              const nextNum = ex.sets.length + 1;
              const nextSet: SetLog = {
                setNumber: nextNum,
                weight: last?.weight || 0,
                reps: last?.reps || 8,
                rpe: last?.rpe ?? 8.5,
                e1rm: last?.e1rm ?? null,
                completed: false,
              };
              return { ...ex, sets: [...ex.sets, nextSet] };
            }),
          },
        };
      });
    },
    [commit]
  );

  const removeDraftSet = useCallback(
    (programExerciseId: string, setNumber: number) => {
      commit((s) => {
        if (!s.activeDraft) return s;
        return {
          ...s,
          activeDraft: {
            ...s.activeDraft,
            exercises: s.activeDraft.exercises.map((ex) => {
              if (ex.programExerciseId !== programExerciseId) return ex;
              const filtered = ex.sets
                .filter((st) => st.setNumber !== setNumber)
                .map((st, idx) => ({ ...st, setNumber: idx + 1 }));
              return { ...ex, sets: filtered };
            }),
          },
        };
      });
    },
    [commit]
  );

  const updateDraftExerciseNote = useCallback(
    (programExerciseId: string, note: string) => {
      commit((s) => {
        if (!s.activeDraft) return s;
        return {
          ...s,
          activeDraft: {
            ...s.activeDraft,
            exercises: s.activeDraft.exercises.map((ex) =>
              ex.programExerciseId === programExerciseId ? { ...ex, note } : ex
            ),
          },
        };
      });
    },
    [commit]
  );

  const swapDraftExercise = useCallback(
    (programExerciseId: string, newExercise: Exercise) => {
      commit((s) => {
        if (!s.activeDraft) return s;
        return {
          ...s,
          activeDraft: {
            ...s.activeDraft,
            exercises: s.activeDraft.exercises.map((ex) =>
              ex.programExerciseId === programExerciseId
                ? {
                    ...ex,
                    exerciseId: newExercise.id,
                    exerciseName: newExercise.name,
                    targetMuscle: newExercise.muscleGroup,
                  }
                : ex
            ),
          },
        };
      });
    },
    [commit]
  );

  const setDraftRestTimer = useCallback(
    (endsAt: number | null, totalSeconds?: number) => {
      commit((s) => {
        if (!s.activeDraft) return s;
        return {
          ...s,
          activeDraft: {
            ...s.activeDraft,
            restTimerEndsAt: endsAt,
            restTimerTotalSeconds:
              totalSeconds ?? s.activeDraft.restTimerTotalSeconds ?? 90,
          },
        };
      });
    },
    [commit]
  );

  const setDraftActiveIndex = useCallback(
    (index: number) => {
      commit((s) => {
        if (!s.activeDraft) return s;
        const clamped = Math.max(
          0,
          Math.min(index, Math.max(0, s.activeDraft.exercises.length - 1))
        );
        return {
          ...s,
          activeDraft: {
            ...s.activeDraft,
            activeExerciseIndex: clamped,
          },
        };
      });
    },
    [commit]
  );

  const toggleSkipDraftExercise = useCallback(
    (programExerciseId: string) => {
      commit((s) => {
        if (!s.activeDraft) return s;
        const skipped = s.activeDraft.skippedExerciseIds || [];
        const exists = skipped.includes(programExerciseId);
        return {
          ...s,
          activeDraft: {
            ...s.activeDraft,
            skippedExerciseIds: exists
              ? skipped.filter((id) => id !== programExerciseId)
              : [...skipped, programExerciseId],
          },
        };
      });
    },
    [commit]
  );

  const restoreDraftSnapshot = useCallback(
    (snapshot: ActiveWorkoutDraft) => {
      commit((s) => ({
        ...s,
        activeDraft: {
          ...snapshot,
          restTimerEndsAt: null,
        },
      }));
    },
    [commit]
  );

  const cancelDraft = useCallback(
    () => commit((s) => ({ ...s, activeDraft: null })),
    [commit]
  );

  const completeWorkout = useCallback(
    (meta?: {
      difficulty?: number;
      outcome?: WorkoutLog["outcome"];
      notes?: string;
    }): WorkoutLog | null => {
      const current = stateRef.current;
      const draft = current.activeDraft;
      if (!draft) return null;

      const end = new Date();
      const startMs = Date.parse(draft.startedAt) || end.getTime();
      const durationMinutes = Math.max(
        1,
        Math.round((end.getTime() - startMs) / 60000)
      );

      let totalTonnage = 0;
      let completedSets = 0;
      for (const ex of draft.exercises) {
        for (const st of ex.sets) {
          if (st.completed) {
            completedSets += 1;
            if (!st.isWarmup) {
              totalTonnage += (st.weight || 0) * (st.reps || 0);
            }
          }
        }
      }

      const createdLog: WorkoutLog = {
        id: `wlog-${Date.now()}`,
        microcycleId: draft.microcycleId,
        microcycleLabel: draft.microcycleLabel,
        sessionId: draft.sessionId,
        sessionTitle: draft.sessionTitle,
        startedAt: draft.startedAt,
        completedAt: end.toISOString(),
        durationMinutes,
        totalTonnage: Math.round(totalTonnage),
        completedSets,
        difficulty: meta?.difficulty,
        outcome: meta?.outcome,
        notes: meta?.notes,
        exercises: draft.exercises,
      };

      // Update app state cleanly without side effects inside updater
      commit((s) => {
        const nextLogs = [createdLog, ...s.workoutLogs];
        // Auto-advance microcycle if all sessions in current week are now completed
        let nextMcId = s.activeMicrocycleId;
        const mcIdx = s.microcycles.findIndex((m) => m.id === draft.microcycleId);
        const mc = mcIdx >= 0 ? s.microcycles[mcIdx] : undefined;
        if (mc && mcIdx < s.microcycles.length - 1) {
          const doneIds = new Set(
            nextLogs
              .filter((l) => l.microcycleId === mc.id)
              .map((l) => l.sessionId)
          );
          if (mc.sessions.every((sess) => doneIds.has(sess.id))) {
            nextMcId = s.microcycles[mcIdx + 1].id;
          }
        }

        return {
          ...s,
          activeMicrocycleId: nextMcId,
          activeDraft: null,
          workoutLogs: nextLogs,
        };
      });

      setLastCompletedWorkout(createdLog);

      // Push normalized workout_logs record cleanly outside state updater
      const sb = getSupabaseClient();
      if (sb && userId) {
        sb.from("workout_logs")
          .upsert({
            id: createdLog.id,
            user_id: userId,
            microcycle_id: createdLog.microcycleId,
            session_id: createdLog.sessionId,
            session_title: createdLog.sessionTitle,
            completed_at: createdLog.completedAt,
            duration_minutes: createdLog.durationMinutes,
            total_tonnage: createdLog.totalTonnage,
            difficulty: createdLog.difficulty ?? null,
            notes: createdLog.notes ?? null,
            payload: createdLog,
          })
          .then(({ error }) => {
            if (error) setSyncError(error.message);
          });
      }

      return createdLog;
    },
    [commit, userId]
  );

  const updateProgramExercise = useCallback(
    (
      microcycleId: string,
      sessionId: string,
      programExerciseId: string,
      patch: Partial<ProgramExercise>
    ) => {
      commit((s) => ({
        ...s,
        microcycles: s.microcycles.map((mc) =>
          mc.id !== microcycleId
            ? mc
            : {
                ...mc,
                sessions: mc.sessions.map((sess) =>
                  sess.id !== sessionId
                    ? sess
                    : {
                        ...sess,
                        exercises: sess.exercises.map((ex) =>
                          ex.id === programExerciseId ? { ...ex, ...patch } : ex
                        ),
                      }
                ),
              }
        ),
      }));
    },
    [commit]
  );

  const addExerciseToSession = useCallback(
    (
      microcycleId: string,
      sessionId: string,
      exercise: Exercise,
      jumpSetGroup = "D"
    ) => {
      commit((s) => ({
        ...s,
        microcycles: s.microcycles.map((mc) =>
          mc.id !== microcycleId
            ? mc
            : {
                ...mc,
                sessions: mc.sessions.map((sess) => {
                  if (sess.id !== sessionId) return sess;
                  const restSec = exercise.defaultRestSeconds ?? 90;
                  const newPe: ProgramExercise = {
                    id: `pe-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
                    exerciseId: exercise.id,
                    exerciseName: exercise.name,
                    targetMuscle: exercise.muscleGroup,
                    rmTag: exercise.rmCategory,
                    jumpSetGroup,
                    jumpSetOrder: 1,
                    sets: 3,
                    repRange: "8-12",
                    rest: `${restSec} s`,
                    restSeconds: restSec,
                    weightStepKg: exercise.weightStepKg ?? 2.5,
                    videoUrl: exercise.videoUrl,
                    notes: exercise.notes,
                  };
                  return { ...sess, exercises: [...sess.exercises, newPe] };
                }),
              }
        ),
      }));
    },
    [commit]
  );

  const removeExerciseFromSession = useCallback(
    (microcycleId: string, sessionId: string, programExerciseId: string) => {
      commit((s) => ({
        ...s,
        microcycles: s.microcycles.map((mc) =>
          mc.id !== microcycleId
            ? mc
            : {
                ...mc,
                sessions: mc.sessions.map((sess) =>
                  sess.id !== sessionId
                    ? sess
                    : {
                        ...sess,
                        exercises: sess.exercises.filter(
                          (ex) => ex.id !== programExerciseId
                        ),
                      }
                ),
              }
        ),
      }));
    },
    [commit]
  );

  const updateExerciseDefaults = useCallback(
    (
      exerciseId: string,
      patch: { defaultRestSeconds?: number; weightStepKg?: number },
      programContext?: {
        microcycleId: string;
        sessionId: string;
        programExerciseId: string;
      }
    ) => {
      commit((s) => ({
        ...s,
        exercises: s.exercises.map((ex) =>
          ex.id === exerciseId ? { ...ex, ...patch } : ex
        ),
        microcycles: programContext
          ? s.microcycles.map((mc) =>
              mc.id !== programContext.microcycleId
                ? mc
                : {
                    ...mc,
                    sessions: mc.sessions.map((sess) =>
                      sess.id !== programContext.sessionId
                        ? sess
                        : {
                            ...sess,
                            exercises: sess.exercises.map((pe) =>
                              pe.id !== programContext.programExerciseId
                                ? pe
                                : {
                                    ...pe,
                                    ...(patch.defaultRestSeconds !== undefined
                                      ? {
                                          restSeconds: patch.defaultRestSeconds,
                                          rest: `${patch.defaultRestSeconds} s`,
                                        }
                                      : {}),
                                    ...(patch.weightStepKg !== undefined
                                      ? { weightStepKg: patch.weightStepKg }
                                      : {}),
                                  }
                            ),
                          }
                    ),
                  }
            )
          : s.microcycles,
      }));
    },
    [commit]
  );

  const reorderSessionExercises = useCallback(
    (
      microcycleId: string,
      sessionId: string,
      fromIndex: number,
      toIndex: number
    ) => {
      commit((s) => ({
        ...s,
        microcycles: s.microcycles.map((mc) =>
          mc.id !== microcycleId
            ? mc
            : {
                ...mc,
                sessions: mc.sessions.map((sess) => {
                  if (sess.id !== sessionId) return sess;
                  const list = [...sess.exercises];
                  if (
                    fromIndex < 0 ||
                    toIndex < 0 ||
                    fromIndex >= list.length ||
                    toIndex >= list.length ||
                    fromIndex === toIndex
                  ) {
                    return sess;
                  }
                  const [moved] = list.splice(fromIndex, 1);
                  list.splice(toIndex, 0, moved);
                  return { ...sess, exercises: list };
                }),
              }
        ),
      }));
    },
    [commit]
  );

  const createProgramSession = useCallback(
    (microcycleId: string, title: string): ProgramSession => {
      const currentMc = stateRef.current.microcycles.find(
        (m) => m.id === microcycleId
      );
      const nextNum = (currentMc?.sessions.length || 0) + 1;
      const created: ProgramSession = {
        id: `sess-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        sessionNumber: nextNum,
        title: title.trim() || `Sessione ${nextNum}`,
        exercises: [],
      };
      commit((s) => ({
        ...s,
        microcycles: s.microcycles.map((mc) =>
          mc.id !== microcycleId
            ? mc
            : { ...mc, sessions: [...mc.sessions, created] }
        ),
      }));
      return created;
    },
    [commit]
  );

  const renameProgramSession = useCallback(
    (microcycleId: string, sessionId: string, title: string) => {
      const clean = title.trim();
      if (!clean) return;
      commit((s) => ({
        ...s,
        microcycles: s.microcycles.map((mc) =>
          mc.id !== microcycleId
            ? mc
            : {
                ...mc,
                sessions: mc.sessions.map((sess) =>
                  sess.id === sessionId ? { ...sess, title: clean } : sess
                ),
              }
        ),
      }));
    },
    [commit]
  );

  const deleteProgramSession = useCallback(
    (microcycleId: string, sessionId: string) => {
      commit((s) => ({
        ...s,
        microcycles: s.microcycles.map((mc) =>
          mc.id !== microcycleId
            ? mc
            : {
                ...mc,
                sessions: mc.sessions.filter((sess) => sess.id !== sessionId),
              }
        ),
      }));
    },
    [commit]
  );

  const updateWorkoutLog = useCallback(
    (logId: string, updater: (prev: WorkoutLog) => WorkoutLog) => {
      let updatedRecord: WorkoutLog | null = null;
      commit((s) => ({
        ...s,
        workoutLogs: s.workoutLogs.map((w) => {
          if (w.id !== logId) return w;
          const draft = updater(w);
          let totalTonnage = 0;
          let completedSets = 0;
          const recalculatedExercises = draft.exercises.map((ex) => ({
            ...ex,
            sets: ex.sets.map((st, idx) => {
              const e1rm = calculateE1RM(
                st.weight,
                st.reps,
                st.rpe,
                s.rpeTable
              );
              if (st.completed) {
                completedSets += 1;
                if (!st.isWarmup) {
                  totalTonnage += (st.weight || 0) * (st.reps || 0);
                }
              }
              return { ...st, setNumber: idx + 1, e1rm };
            }),
          }));
          updatedRecord = {
            ...draft,
            exercises: recalculatedExercises,
            completedSets,
            totalTonnage: Math.round(totalTonnage),
          };
          return updatedRecord;
        }),
      }));

      const sb = getSupabaseClient();
      if (sb && userId && updatedRecord) {
        const rec: WorkoutLog = updatedRecord;
        sb.from("workout_logs")
          .upsert({
            id: rec.id,
            user_id: userId,
            microcycle_id: rec.microcycleId,
            session_id: rec.sessionId,
            session_title: rec.sessionTitle,
            completed_at: rec.completedAt,
            duration_minutes: rec.durationMinutes,
            total_tonnage: rec.totalTonnage,
            difficulty: rec.difficulty ?? null,
            notes: rec.notes ?? null,
            payload: rec,
          })
          .then(({ error }) => {
            if (error) setSyncError(error.message);
          });
      }
    },
    [commit, userId]
  );

  const deleteWorkoutLog = useCallback(
    (logId: string) => {
      commit((s) => ({
        ...s,
        workoutLogs: s.workoutLogs.filter((w) => w.id !== logId),
      }));
      const sb = getSupabaseClient();
      if (sb && userId) {
        sb.from("workout_logs")
          .delete()
          .eq("id", logId)
          .eq("user_id", userId)
          .then(({ error }) => {
            if (error) setSyncError(error.message);
          });
      }
    },
    [commit, userId]
  );

  const addCustomExercise = useCallback(
    (ex: Omit<Exercise, "id" | "isCustom">): Exercise => {
      const created: Exercise = {
        ...ex,
        id: `ex-custom-${Date.now()}`,
        isCustom: true,
      };
      commit((s) => ({ ...s, exercises: [created, ...s.exercises] }));
      return created;
    },
    [commit]
  );

  const getMacroDay = useCallback(
    (date = getTodayIso()): MacroDayLog => {
      const existing = state.macroDays[date];
      if (existing) return existing;
      return {
        date,
        profileId: isWeekendDay(date) ? "weekend" : "weekday",
        entries: [],
        supplementsChecked: [],
      };
    },
    [state.macroDays]
  );

  const setDayMacroProfile = useCallback(
    (date: string, profileId: MacroProfileId) => {
      commit((s) => {
        const cur = s.macroDays[date] || {
          date,
          profileId,
          entries: [],
          supplementsChecked: [],
        };
        return {
          ...s,
          macroDays: {
            ...s.macroDays,
            [date]: { ...cur, profileId },
          },
        };
      });
    },
    [commit]
  );

  const addMacroEntry = useCallback(
    (entry: Omit<MacroEntry, "id" | "createdAt">, date = getTodayIso()) => {
      commit((s) => {
        const cur = s.macroDays[date] || {
          date,
          profileId: isWeekendDay(date) ? "weekend" : "weekday",
          entries: [],
          supplementsChecked: [],
        };
        const created: MacroEntry = {
          ...entry,
          id: `me-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          createdAt: new Date().toISOString(),
        };
        return {
          ...s,
          macroDays: {
            ...s.macroDays,
            [date]: {
              ...cur,
              entries: [...cur.entries, created],
            },
          },
        };
      });
    },
    [commit]
  );

  const removeMacroEntry = useCallback(
    (entryId: string, date = getTodayIso()) => {
      commit((s) => {
        const cur = s.macroDays[date];
        if (!cur) return s;
        return {
          ...s,
          macroDays: {
            ...s.macroDays,
            [date]: {
              ...cur,
              entries: cur.entries.filter((e) => e.id !== entryId),
            },
          },
        };
      });
    },
    [commit]
  );

  const toggleSupplement = useCallback(
    (supId: string, date = getTodayIso()) => {
      commit((s) => {
        const cur = s.macroDays[date] || {
          date,
          profileId: isWeekendDay(date) ? "weekend" : "weekday",
          entries: [],
          supplementsChecked: [],
        };
        const exists = cur.supplementsChecked.includes(supId);
        return {
          ...s,
          macroDays: {
            ...s.macroDays,
            [date]: {
              ...cur,
              supplementsChecked: exists
                ? cur.supplementsChecked.filter((id) => id !== supId)
                : [...cur.supplementsChecked, supId],
            },
          },
        };
      });
    },
    [commit]
  );

  const updateMacroProfiles = useCallback(
    (macroProfiles: Record<MacroProfileId, MacroTargetProfile>) => {
      commit((s) => ({ ...s, macroProfiles }));
    },
    [commit]
  );

  const regenerateChefPlan = useCallback(
    (filter?: ChefCategory | "veloce" | "alto_proteico") => {
      commit((s) => ({
        ...s,
        chefPlan: generateWeeklyChefPlan(
          [...s.customRecipes, ...CHEF_RECIPES],
          filter
        ),
      }));
    },
    [commit]
  );

  const swapChefMeal = useCallback(
    (day: DayKey, meal: "pranzo" | "cena") => {
      commit((s) => {
        const recipes = [...s.customRecipes, ...CHEF_RECIPES];
        const slot = s.chefPlan.days[day];
        const currentId =
          meal === "pranzo" ? slot.pranzoRecipeId : slot.cenaRecipeId;
        const otherInDay =
          meal === "pranzo" ? slot.cenaRecipeId : slot.pranzoRecipeId;
        const alt = pickAlternativeRecipe(recipes, currentId, meal, [
          otherInDay,
        ]);
        return {
          ...s,
          chefPlan: {
            ...s.chefPlan,
            days: {
              ...s.chefPlan.days,
              [day]: {
                ...slot,
                ...(meal === "pranzo"
                  ? { pranzoRecipeId: alt.id }
                  : { cenaRecipeId: alt.id }),
              },
            },
          },
        };
      });
    },
    [commit]
  );

  const toggleShoppingItem = useCallback(
    (key: string) => {
      commit((s) => {
        const exists = s.chefPlan.checkedShoppingKeys.includes(key);
        return {
          ...s,
          chefPlan: {
            ...s.chefPlan,
            checkedShoppingKeys: exists
              ? s.chefPlan.checkedShoppingKeys.filter((k) => k !== key)
              : [...s.chefPlan.checkedShoppingKeys, key],
          },
        };
      });
    },
    [commit]
  );

  const addCustomRecipe = useCallback(
    (recipe: Omit<ChefRecipe, "id" | "isCustom">): ChefRecipe => {
      const created: ChefRecipe = {
        ...recipe,
        id: `custom-r-${Date.now()}`,
        isCustom: true,
      };
      commit((s) => ({
        ...s,
        customRecipes: [created, ...s.customRecipes],
      }));
      return created;
    },
    [commit]
  );

  const addWeighIn = useCallback(
    (weightKg: number, note?: string) => {
      if (!Number.isFinite(weightKg) || weightKg <= 0) return;
      commit((s) => ({
        ...s,
        athlete: { ...s.athlete, weightKg },
        weighIns: [
          {
            id: `wi-${Date.now()}`,
            date: getTodayIso(),
            weightKg,
            note,
          },
          ...s.weighIns,
        ],
      }));
    },
    [commit]
  );

  const updateHouseholdSize = useCallback(
    (householdSize: number) => {
      commit((s) => ({
        ...s,
        athlete: {
          ...s.athlete,
          householdSize: Math.max(1, Math.min(12, householdSize)),
        },
      }));
    },
    [commit]
  );

  const signInWithPassword = useCallback(
    async (email: string, password: string): Promise<string | null> => {
      const sb = getSupabaseClient();
      if (!sb) return "Supabase non configurato";
      const { error } = await sb.auth.signInWithPassword({ email, password });
      return error ? error.message : null;
    },
    []
  );

  const signUpWithPassword = useCallback(
    async (email: string, password: string): Promise<string | null> => {
      const sb = getSupabaseClient();
      if (!sb) return "Supabase non configurato";
      const { error } = await sb.auth.signUp({ email, password });
      return error ? error.message : null;
    },
    []
  );

  const signOut = useCallback(async () => {
    const sb = getSupabaseClient();
    if (!sb) return;
    await sb.auth.signOut();
  }, []);

  const forceSyncNow = useCallback(async () => {
    if (!userId) return;
    await pushToCloud(stateRef.current, userId);
  }, [pushToCloud, userId]);

  const exportBackupJson = useCallback(
    () => JSON.stringify(stateRef.current, null, 2),
    []
  );

  const importBackupJson = useCallback(
    (jsonText: string): boolean => {
      try {
        const parsed = JSON.parse(jsonText) as Partial<AppState>;
        commit(() => mergeHydratedState(parsed));
        return true;
      } catch {
        return false;
      }
    },
    [commit]
  );

  const value: AppContextValue = {
    state,
    mounted,
    resolvedTheme,
    allRecipes,
    syncStatus,
    syncError,
    lastSyncedAt,
    userEmail,
    supabaseEnabled,
    lastCompletedWorkout,
    dismissCompletedSummary,
    setTheme,
    setUnit,
    setSoundEnabled,
    setActiveMicrocycle,
    startWorkout,
    updateDraftSet,
    addDraftSet,
    removeDraftSet,
    updateDraftExerciseNote,
    swapDraftExercise,
    setDraftRestTimer,
    setDraftActiveIndex,
    toggleSkipDraftExercise,
    restoreDraftSnapshot,
    cancelDraft,
    completeWorkout,
    updateWorkoutLog,
    deleteWorkoutLog,
    updateProgramExercise,
    updateExerciseDefaults,
    addExerciseToSession,
    removeExerciseFromSession,
    reorderSessionExercises,
    createProgramSession,
    renameProgramSession,
    deleteProgramSession,
    addCustomExercise,
    getMacroDay,
    setDayMacroProfile,
    addMacroEntry,
    removeMacroEntry,
    toggleSupplement,
    updateMacroProfiles,
    regenerateChefPlan,
    swapChefMeal,
    toggleShoppingItem,
    addCustomRecipe,
    addWeighIn,
    updateHouseholdSize,
    signInWithPassword,
    signUpWithPassword,
    signOut,
    forceSyncNow,
    exportBackupJson,
    importBackupJson,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useAppStore() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useAppStore must be used inside AppStoreProvider");
  return ctx;
}
