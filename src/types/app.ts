export type ThemeMode = "light" | "dark" | "system";
export type WeightUnit = "kg" | "lb";

export type ReferenceLift = {
  pattern: string;
  exerciseName: string;
  loadKg: number | null;
  reps: number | null;
  rpe: number | null;
  e1rm: number | null;
};

export type AthleteProfile = {
  name: string;
  sex: string;
  heightCm: number;
  weightKg: number;
  experience: string;
  weeklySessions: number;
  goal: string;
  equipment: string;
  householdSize: number;
  referenceLifts: ReferenceLift[];
};

export type Exercise = {
  id: string;
  name: string;
  muscleGroup: string;
  rmCategory?: string;
  videoUrl?: string;
  notes?: string;
  isCustom?: boolean;
  defaultRestSeconds?: number;
  weightStepKg?: number;
};

export type ProgramExercise = {
  id: string;
  exerciseId: string;
  exerciseName: string;
  targetMuscle: string;
  rmTag?: string;
  jumpSetGroup: string; // "A" | "B" | "C" | "D"
  jumpSetOrder: 1 | 2;
  sets: number;
  repRange: string;
  rest: string;
  restSeconds?: number;
  weightStepKg?: number;
  targetPct?: number;
  targetLoad?: number;
  targetRpe?: number;
  videoUrl?: string;
  notes?: string;
};

export type ProgramSession = {
  id: string;
  sessionNumber: number;
  title: string;
  exercises: ProgramExercise[];
};

export type ProgramMicrocycle = {
  id: string;
  weekNumber: number;
  label: string;
  shortLabel: string;
  sessions: ProgramSession[];
};

export type SetLog = {
  setNumber: number;
  weight: number;
  reps: number;
  rpe: number | null;
  e1rm: number | null;
  completed: boolean;
  isWarmup?: boolean;
};

export type ExerciseWorkoutLog = {
  programExerciseId: string;
  exerciseId: string;
  exerciseName: string;
  targetMuscle: string;
  sets: SetLog[];
  note?: string;
};

export type WorkoutLog = {
  id: string;
  microcycleId: string;
  microcycleLabel: string;
  sessionId: string;
  sessionTitle: string;
  startedAt: string;
  completedAt: string;
  durationMinutes: number;
  totalTonnage: number;
  completedSets: number;
  difficulty?: number; // 1..5
  outcome?: "Sopra le attese" | "In linea" | "Più dura del previsto";
  notes?: string;
  exercises: ExerciseWorkoutLog[];
};

export type ActiveWorkoutDraft = {
  microcycleId: string;
  microcycleLabel: string;
  sessionId: string;
  sessionTitle: string;
  startedAt: string;
  exercises: ExerciseWorkoutLog[];
  activeExerciseIndex?: number;
  restTimerEndsAt?: number | null;
  restTimerTotalSeconds?: number;
  skippedExerciseIds?: string[];
};

export type MacroProfileId = "weekday" | "weekend";

export type MacroTargetProfile = {
  id: MacroProfileId;
  label: string;
  daysPerWeek: number;
  protein: number;
  carbs: number;
  fat: number;
  kcal: number;
  note?: string;
};

export type MacroEntry = {
  id: string;
  label: string;
  protein: number;
  carbs: number;
  fat: number;
  kcal: number;
  source: "quick" | "chef" | "manual";
  recipeId?: string;
  createdAt: string;
};

export type MacroDayLog = {
  date: string; // YYYY-MM-DD
  profileId: MacroProfileId;
  entries: MacroEntry[];
  supplementsChecked: string[];
};

export type GroceryAisle =
  | "Macelleria & Pesce"
  | "Ortofrutta"
  | "Dispensa & Pasta"
  | "Latticini & Uova"
  | "Altro";

export type RecipeIngredient = {
  name: string;
  amount: number;
  unit: string;
  aisle: GroceryAisle;
};

export type ChefCategory =
  | "carne"
  | "pesce"
  | "pasta"
  | "piatto_unico"
  | "vegetariano"
  | "weekend";

export type ChefRecipe = {
  id: string;
  title: string;
  mealType: "pranzo" | "cena" | "entrambi";
  category: ChefCategory;
  prepMinutes: number;
  tags: string[];
  ingredientsFor5: RecipeIngredient[];
  chefSteps: string[];
  gianmariaTweak: string;
  gianmariaMacros: {
    kcal: number;
    protein: number;
    carbs: number;
    fat: number;
  };
  isCustom?: boolean;
};

export type DayKey = "lun" | "mar" | "mer" | "gio" | "ven" | "sab" | "dom";

export type WeeklyChefPlan = {
  weekStartIso: string;
  days: Record<
    DayKey,
    {
      pranzoRecipeId: string;
      cenaRecipeId: string;
      pranzoNote?: string;
      cenaNote?: string;
    }
  >;
  checkedShoppingKeys: string[];
};

export type WeighIn = {
  id: string;
  date: string;
  weightKg: number;
  note?: string;
};

export type SupplementItem = {
  id: string;
  name: string;
  active: boolean;
};

export type RpeTable = Record<string, Record<string, number>>;

export type AppState = {
  version: number;
  updatedAt: string;
  theme: ThemeMode;
  unit: WeightUnit;
  soundEnabled: boolean;
  activeMicrocycleId: string;
  athlete: AthleteProfile;
  ptRules: string[];
  macroProfiles: Record<MacroProfileId, MacroTargetProfile>;
  supplements: SupplementItem[];
  rpeTable: RpeTable;
  exercises: Exercise[];
  microcycles: ProgramMicrocycle[];
  workoutLogs: WorkoutLog[];
  activeDraft: ActiveWorkoutDraft | null;
  macroDays: Record<string, MacroDayLog>;
  customRecipes: ChefRecipe[];
  chefPlan: WeeklyChefPlan;
  weighIns: WeighIn[];
};
