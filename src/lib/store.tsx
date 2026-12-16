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
  WorkoutLog,
} from "@/types/app";

const STORAGE_KEY = "gfit_app_state_v1";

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
    version: 1,
    updatedAt: new Date().toISOString(),
    theme: "light",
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
    chefPlan: generateWeeklyChefPlan(CHEF_RECIPES),
    weighIns: [],
  };
}

function mergeHydratedState(raw: Partial<AppState> | null): AppState {
  const base = createInitialState();
  if (!raw || typeof raw !== "object") return base;
  return {
    ...base,
    ...raw,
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
  userEmail: string | null;
  supabaseEnabled: boolean;
  setTheme: (theme: ThemeMode) => void;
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
  cancelDraft: () => void;
  completeWorkout: (meta?: {
    difficulty?: number;
    outcome?: WorkoutLog["outcome"];
    notes?: string;
  }) => WorkoutLog | null;
  updateProgramExercise: (
    microcycleId: string,
    sessionId: string,
    programExerciseId: string,
    patch: Partial<ProgramExercise>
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
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [userId, setUserId] = useState<string | null>(null);

  const pushTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const supabaseEnabled = isSupabaseConfigured();

  // Hydrate from localStorage on mount
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<AppState>;
        setState(mergeHydratedState(parsed));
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

  const resolvedTheme: "light" | "dark" =
    state.theme === "system" ? (systemDark ? "dark" : "light") : state.theme;

  // Apply theme attribute to <html>
  useEffect(() => {
    if (!mounted) return;
    document.documentElement.setAttribute("data-theme", resolvedTheme);
    try {
      localStorage.setItem("gfit_theme_cache", state.theme);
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

  const pullCloudState = useCallback(async (uid: string) => {
    const sb = getSupabaseClient();
    if (!sb) return;
    setSyncStatus("syncing");
    try {
      const { data, error } = await sb
        .from("user_app_state")
        .select("state, updated_at")
        .eq("user_id", uid)
        .maybeSingle();

      if (error) throw error;

      if (data?.state) {
        const cloudState = data.state as Partial<AppState>;
        setState((local) => {
          const cloudTime = Date.parse(cloudState.updatedAt || data.updated_at || "0");
          const localTime = Date.parse(local.updatedAt || "0");
          if (cloudTime > localTime) {
            return mergeHydratedState(cloudState);
          }
          return local;
        });
      }
      setSyncStatus("synced");
    } catch {
      setSyncStatus("offline");
    }
  }, []);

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
        setSyncStatus("auth_needed");
      }
    });

    return () => {
      sub.subscription.unsubscribe();
    };
  }, [pullCloudState]);

  const pushToCloud = useCallback(
    async (nextState: AppState, uid: string) => {
      const sb = getSupabaseClient();
      if (!sb) return;
      setSyncStatus("syncing");
      try {
        const { error } = await sb.from("user_app_state").upsert(
          {
            user_id: uid,
            state: nextState,
            updated_at: nextState.updatedAt,
          },
          { onConflict: "user_id" }
        );
        if (error) throw error;
        setSyncStatus("synced");
      } catch {
        setSyncStatus("offline");
      }
    },
    []
  );

  // Debounced cloud sync on state updates
  useEffect(() => {
    if (!mounted || !userId || !supabaseEnabled) return;
    if (pushTimerRef.current) clearTimeout(pushTimerRef.current);
    pushTimerRef.current = setTimeout(() => {
      pushToCloud(state, userId);
    }, 1400);
    return () => {
      if (pushTimerRef.current) clearTimeout(pushTimerRef.current);
    };
  }, [mounted, state, userId, supabaseEnabled, pushToCloud]);

  const commit = useCallback((updater: (prev: AppState) => AppState) => {
    setState((prev) => {
      const next = updater(prev);
      return {
        ...next,
        updatedAt: new Date().toISOString(),
      };
    });
  }, []);

  const allRecipes = useMemo(
    () => [...state.customRecipes, ...CHEF_RECIPES],
    [state.customRecipes]
  );

  const setTheme = useCallback(
    (theme: ThemeMode) => commit((s) => ({ ...s, theme })),
    [commit]
  );

  const setActiveMicrocycle = useCallback(
    (activeMicrocycleId: string) =>
      commit((s) => ({ ...s, activeMicrocycleId })),
    [commit]
  );

  const startWorkout = useCallback(
    (microcycleId: string, session: ProgramSession) => {
      commit((s) => {
        const mc = s.microcycles.find((m) => m.id === microcycleId);
        // Find previous log for each exercise to pre-fill helpful weights
        const lastLogByExercise = new Map<string, SetLog[]>();
        for (const wLog of s.workoutLogs) {
          for (const ex of wLog.exercises) {
            if (!lastLogByExercise.has(ex.exerciseId) && ex.sets.length > 0) {
              lastLogByExercise.set(ex.exerciseId, ex.sets);
            }
          }
        }

        const draft: ActiveWorkoutDraft = {
          microcycleId,
          microcycleLabel: mc?.label || "Allenamento",
          sessionId: session.id,
          sessionTitle: session.title,
          startedAt: new Date().toISOString(),
          exercises: session.exercises.map((pe) => {
            const prevSets = lastLogByExercise.get(pe.exerciseId);
            const defaultReps = parseInt(pe.repRange, 10) || 8;
            const sets: SetLog[] = Array.from({ length: pe.sets || 3 }, (_, idx) => {
              const prev = prevSets?.[idx] || prevSets?.[0];
              const weight = pe.targetLoad || prev?.weight || 0;
              const reps = prev?.reps || defaultReps;
              const rpe = pe.targetRpe || prev?.rpe || 8.5;
              return {
                setNumber: idx + 1,
                weight,
                reps,
                rpe,
                e1rm: calculateE1RM(weight, reps, rpe, s.rpeTable),
                completed: false,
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
      let createdLog: WorkoutLog | null = null;
      commit((s) => {
        if (!s.activeDraft) return s;
        const draft = s.activeDraft;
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
              totalTonnage += (st.weight || 0) * (st.reps || 0);
            }
          }
        }

        createdLog = {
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

        // Also push to normalized workout_logs if signed in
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
            .then(() => {});
        }

        return {
          ...s,
          activeDraft: null,
          workoutLogs: [createdLog, ...s.workoutLogs],
        };
      });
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
                  const newPe: ProgramExercise = {
                    id: `pe-${Date.now()}`,
                    exerciseId: exercise.id,
                    exerciseName: exercise.name,
                    targetMuscle: exercise.muscleGroup,
                    rmTag: exercise.rmCategory,
                    jumpSetGroup,
                    jumpSetOrder: 1,
                    sets: 3,
                    repRange: "8-12",
                    rest: "1,5-3 minuti",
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
    await pushToCloud(state, userId);
  }, [pushToCloud, state, userId]);

  const exportBackupJson = useCallback(
    () => JSON.stringify(state, null, 2),
    [state]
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
    userEmail,
    supabaseEnabled,
    setTheme,
    setActiveMicrocycle,
    startWorkout,
    updateDraftSet,
    addDraftSet,
    removeDraftSet,
    updateDraftExerciseNote,
    swapDraftExercise,
    cancelDraft,
    completeWorkout,
    updateProgramExercise,
    addExerciseToSession,
    removeExerciseFromSession,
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
