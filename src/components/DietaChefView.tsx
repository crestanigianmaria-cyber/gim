"use client";

import React, { useMemo, useState } from "react";
import {
  Check,
  ChefHat,
  ChevronDown,
  ChevronUp,
  Copy,
  Plus,
  RefreshCw,
  Share2,
  ShoppingCart,
  Sparkles,
  Trash2,
  Utensils,
  X,
} from "lucide-react";
import {
  buildShoppingList,
  DAY_ORDER,
  formatPlanForWhatsApp,
  getTodayDayKey,
} from "@/data/chef-recipes";
import { getTodayIso } from "@/lib/rpe";
import { useAppStore } from "@/lib/store";
import { MacroRings } from "@/components/MacroRings";
import type { ChefCategory, DayKey, GroceryAisle } from "@/types/app";

type SubMode = "chef" | "macros";
type FilterKey = "tutti" | "veloce" | "alto_proteico" | ChefCategory;

const FILTER_CHIPS: Array<{ key: FilterKey; label: string }> = [
  { key: "tutti", label: "Variato (Tutti)" },
  { key: "veloce", label: "Veloce ≤25m" },
  { key: "alto_proteico", label: "Alto Proteico" },
  { key: "pesce", label: "Pesce" },
  { key: "carne", label: "Carne" },
  { key: "pasta", label: "Pasta" },
  { key: "vegetariano", label: "Vegetariano" },
  { key: "weekend", label: "Weekend" },
];

const QUICK_MACROS = [
  { label: "Colazione Proteica", protein: 40, carbs: 45, fat: 18 },
  { label: "Spuntino Whey + Frutta Secca", protein: 35, carbs: 10, fat: 16 },
  { label: "Pre/Post Allenamento", protein: 35, carbs: 55, fat: 5 },
  { label: "+25g Proteine", protein: 25, carbs: 0, fat: 2 },
  { label: "+40g Carbo", protein: 0, carbs: 40, fat: 0 },
  { label: "+15g Grassi / Olio", protein: 0, carbs: 0, fat: 15 },
];

export function DietaChefView() {
  const {
    state,
    allRecipes,
    getMacroDay,
    setDayMacroProfile,
    addMacroEntry,
    removeMacroEntry,
    toggleSupplement,
    regenerateChefPlan,
    swapChefMeal,
    toggleShoppingItem,
    addCustomRecipe,
  } = useAppStore();

  const [subMode, setSubMode] = useState<SubMode>("chef");
  const [selectedDay, setSelectedDay] = useState<DayKey>(() => getTodayDayKey());
  const [showFullWeek, setShowFullWeek] = useState(false);
  const [chefFilter, setChefFilter] = useState<FilterKey>("tutti");
  const [expandedSteps, setExpandedSteps] = useState<Record<string, boolean>>({});
  const [showShoppingModal, setShowShoppingModal] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);
  const [showCustomRecipeModal, setShowCustomRecipeModal] = useState(false);
  const [copiedMsg, setCopiedMsg] = useState<string | null>(null);

  // Manual macro form
  const [manualLabel, setManualLabel] = useState("");
  const [manualP, setManualP] = useState("");
  const [manualC, setManualC] = useState("");
  const [manualF, setManualF] = useState("");

  // Custom recipe form
  const [crTitle, setCrTitle] = useState("");
  const [crMealType, setCrMealType] = useState<"pranzo" | "cena" | "entrambi">("cena");
  const [crCategory, setCrCategory] = useState<ChefCategory>("carne");
  const [crMinutes, setCrMinutes] = useState(25);
  const [crIngredientsText, setCrIngredientsText] = useState("");
  const [crStepsText, setCrStepsText] = useState("");
  const [crTweak, setCrTweak] = useState("");
  const [crPro, setCrPro] = useState(55);
  const [crCarb, setCrCarb] = useState(50);
  const [crFat, setCrFat] = useState(35);

  const todayIso = getTodayIso();
  const macroDay = getMacroDay(todayIso);
  const target = state.macroProfiles[macroDay.profileId];
  const totals = macroDay.entries.reduce(
    (acc, e) => ({
      protein: acc.protein + e.protein,
      carbs: acc.carbs + e.carbs,
      fat: acc.fat + e.fat,
      kcal: acc.kcal + e.kcal,
    }),
    { protein: 0, carbs: 0, fat: 0, kcal: 0 }
  );

  const recipeMap = useMemo(
    () => new Map(allRecipes.map((r) => [r.id, r])),
    [allRecipes]
  );

  const shoppingGroups = useMemo(
    () => buildShoppingList(state.chefPlan, allRecipes),
    [state.chefPlan, allRecipes]
  );

  const householdScale = (state.athlete.householdSize || 5) / 5;

  const loggedRecipeIds = new Set(
    macroDay.entries.map((e) => e.recipeId).filter(Boolean)
  );

  const handleCopyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedMsg(label);
      setTimeout(() => setCopiedMsg(null), 2200);
    } catch {
      // ignore
    }
  };

  const handleManualAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const p = Number(manualP) || 0;
    const c = Number(manualC) || 0;
    const f = Number(manualF) || 0;
    if (p + c + f <= 0) return;
    addMacroEntry({
      label: manualLabel.trim() || "Pasto rapido",
      protein: p,
      carbs: c,
      fat: f,
      kcal: Math.round(p * 4 + c * 4 + f * 9),
      source: "manual",
    });
    setManualLabel("");
    setManualP("");
    setManualC("");
    setManualF("");
  };

  const handleSaveCustomRecipe = (e: React.FormEvent) => {
    e.preventDefault();
    if (!crTitle.trim()) return;
    const ingredientsFor5 = crIngredientsText
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => ({
        name: line,
        amount: 1,
        unit: "porz. fam",
        aisle: "Altro" as GroceryAisle,
      }));
    const chefSteps = crStepsText
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean);

    addCustomRecipe({
      title: crTitle.trim(),
      mealType: crMealType,
      category: crCategory,
      prepMinutes: Number(crMinutes) || 25,
      tags: ["casa", "famiglia"],
      ingredientsFor5:
        ingredientsFor5.length > 0
          ? ingredientsFor5
          : [{ name: "Ingredienti a piacere", amount: 5, unit: "porz.", aisle: "Altro" }],
      chefSteps:
        chefSteps.length > 0 ? chefSteps : ["Preparazione classica di casa."],
      gianmariaTweak:
        crTweak.trim() ||
        "Prendi una porzione abbondante della componente proteica + un filo d'olio EVO.",
      gianmariaMacros: {
        protein: Number(crPro) || 50,
        carbs: Number(crCarb) || 50,
        fat: Number(crFat) || 35,
        kcal: Math.round(
          (Number(crPro) || 50) * 4 +
            (Number(crCarb) || 50) * 4 +
            (Number(crFat) || 35) * 9
        ),
      },
    });
    setCrTitle("");
    setCrIngredientsText("");
    setCrStepsText("");
    setCrTweak("");
    setShowCustomRecipeModal(false);
  };

  return (
    <div className="space-y-4">
      {/* Header + Segmented Control */}
      <header className="pt-1 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Dieta & Chef</h1>
            <p className="text-xs text-[var(--text-secondary)]">
              Cucina per {state.athlete.householdSize} persone · Macro senza stress
            </p>
          </div>
          {subMode === "chef" && (
            <button
              type="button"
              onClick={() => setShowCustomRecipeModal(true)}
              className="px-3 py-1.5 rounded-full card-surface text-xs font-semibold text-[#007AFF] flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" /> Piatto di casa
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 p-1 rounded-2xl bg-[var(--bg-subtle)]">
          <button
            type="button"
            onClick={() => setSubMode("chef")}
            className={`py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition ${
              subMode === "chef"
                ? "bg-[var(--bg-card)] text-[var(--text-primary)] shadow-xs"
                : "text-[var(--text-secondary)]"
            }`}
          >
            <ChefHat className="w-4 h-4 text-[#FF9F0A]" />
            Chef per {state.athlete.householdSize}
          </button>
          <button
            type="button"
            onClick={() => setSubMode("macros")}
            className={`py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition ${
              subMode === "macros"
                ? "bg-[var(--bg-card)] text-[var(--text-primary)] shadow-xs"
                : "text-[var(--text-secondary)]"
            }`}
          >
            <Utensils className="w-4 h-4 text-[#34C759]" />
            Macro Easy ({Math.round(totals.kcal)} kcal)
          </button>
        </div>
      </header>

      {subMode === "chef" ? (
        <div className="space-y-3.5">
          {/* Chef Action Bar */}
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() =>
                regenerateChefPlan(
                  chefFilter === "tutti" ? undefined : chefFilter
                )
              }
              className="card-surface py-2.5 px-2 text-xs font-semibold flex items-center justify-center gap-1.5 text-[#5E5CE6] active:scale-95 transition"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Nuova Sett.
            </button>
            <button
              type="button"
              onClick={() => setShowShoppingModal(true)}
              className="card-surface py-2.5 px-2 text-xs font-semibold flex items-center justify-center gap-1.5 text-[#34C759] active:scale-95 transition"
            >
              <ShoppingCart className="w-3.5 h-3.5" />
              Lista Spesa
            </button>
            <button
              type="button"
              onClick={() => setShowShareModal(true)}
              className="card-surface py-2.5 px-2 text-xs font-semibold flex items-center justify-center gap-1.5 text-[#007AFF] active:scale-95 transition"
            >
              <Share2 className="w-3.5 h-3.5" />
              Invia Chef
            </button>
          </div>

          {/* Filter Chips */}
          <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {FILTER_CHIPS.map((f) => {
              const active = chefFilter === f.key;
              return (
                <button
                  key={f.key}
                  type="button"
                  onClick={() => {
                    setChefFilter(f.key);
                    if (f.key !== "tutti") {
                      regenerateChefPlan(f.key);
                    }
                  }}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition ${
                    active
                      ? "bg-[#FF9F0A] text-white"
                      : "card-surface text-[var(--text-secondary)]"
                  }`}
                >
                  {f.label}
                </button>
              );
            })}
          </div>

          {/* Day Selector + Full Week toggle */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex gap-1 overflow-x-auto no-scrollbar flex-1">
              {DAY_ORDER.map((d) => {
                const active = !showFullWeek && selectedDay === d.key;
                const isToday = d.key === getTodayDayKey();
                return (
                  <button
                    key={d.key}
                    type="button"
                    onClick={() => {
                      setShowFullWeek(false);
                      setSelectedDay(d.key);
                    }}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition relative ${
                      active
                        ? "bg-[#007AFF] text-white"
                        : "bg-[var(--bg-subtle)] text-[var(--text-secondary)]"
                    }`}
                  >
                    {d.short}
                    {isToday && (
                      <span className="ml-1 inline-block w-1.5 h-1.5 rounded-full bg-[#34C759] align-middle" />
                    )}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setShowFullWeek((w) => !w)}
              className={`px-2.5 py-1.5 rounded-xl text-xs font-semibold shrink-0 ${
                showFullWeek
                  ? "bg-[#5E5CE6] text-white"
                  : "bg-[var(--bg-subtle)] text-[var(--text-secondary)]"
              }`}
            >
              7 Giorni
            </button>
          </div>

          {/* Day Cards or Full Week */}
          {(showFullWeek
            ? DAY_ORDER
            : DAY_ORDER.filter((d) => d.key === selectedDay)
          ).map((d) => {
            const slot = state.chefPlan.days[d.key];
            const pranzo = slot ? recipeMap.get(slot.pranzoRecipeId) : undefined;
            const cena = slot ? recipeMap.get(slot.cenaRecipeId) : undefined;

            return (
              <div key={d.key} className="space-y-3">
                {showFullWeek && (
                  <h2 className="text-sm font-bold uppercase tracking-wider text-[var(--text-tertiary)] pt-1">
                    {d.label}
                  </h2>
                )}

                {[
                  { meal: "pranzo" as const, label: "Pranzo", recipe: pranzo },
                  { meal: "cena" as const, label: "Cena", recipe: cena },
                ].map(({ meal, label, recipe }) => {
                  if (!recipe) return null;
                  const stepKey = `${d.key}-${meal}`;
                  const showSteps = Boolean(expandedSteps[stepKey]);
                  const logged = loggedRecipeIds.has(recipe.id);

                  return (
                    <article
                      key={stepKey}
                      className="card-surface p-4 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap mb-1">
                            <span className="text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#FF9F0A]/15 text-[#FF9F0A]">
                              {label}
                            </span>
                            <span className="text-[11px] font-medium text-[var(--text-tertiary)]">
                              {recipe.prepMinutes} min · {recipe.category.replace("_", " ")}
                            </span>
                          </div>
                          <h3 className="text-base font-bold leading-snug">
                            {recipe.title}
                          </h3>
                        </div>

                        <button
                          type="button"
                          onClick={() => swapChefMeal(d.key, meal)}
                          className="shrink-0 px-2.5 py-1.5 rounded-xl bg-[var(--bg-subtle)] text-xs font-semibold flex items-center gap-1 text-[var(--text-primary)] active:scale-95 transition"
                          title="Cambia idea"
                        >
                          <RefreshCw className="w-3.5 h-3.5 text-[#007AFF]" />
                          Cambia
                        </button>
                      </div>

                      {/* Ingredients scaled for householdSize */}
                      <div className="card-elevated p-3">
                        <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-tertiary)] mb-1.5">
                          Ingredienti per {state.athlete.householdSize} persone
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {recipe.ingredientsFor5.map((ing, i) => {
                            const amt = Math.round(ing.amount * householdScale);
                            return (
                              <span
                                key={i}
                                className="text-xs px-2 py-0.5 rounded-lg bg-[var(--bg-card)] border border-[var(--border-subtle)]"
                              >
                                {ing.name}{" "}
                                <strong className="tabular-nums">
                                  {amt} {ing.unit}
                                </strong>
                              </span>
                            );
                          })}
                        </div>
                      </div>

                      {/* Chef Steps */}
                      <div>
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedSteps((prev) => ({
                              ...prev,
                              [stepKey]: !showSteps,
                            }))
                          }
                          className="text-xs font-semibold text-[var(--text-secondary)] flex items-center gap-1"
                        >
                          Procedimento veloce per lo chef
                          {showSteps ? (
                            <ChevronUp className="w-3.5 h-3.5" />
                          ) : (
                            <ChevronDown className="w-3.5 h-3.5" />
                          )}
                        </button>
                        {showSteps && (
                          <ol className="mt-1.5 space-y-1 text-xs text-[var(--text-secondary)] list-decimal list-inside bg-[var(--bg-elevated)] p-2.5 rounded-xl">
                            {recipe.chefSteps.map((st, idx) => (
                              <li key={idx} className="leading-relaxed">
                                {st}
                              </li>
                            ))}
                          </ol>
                        )}
                      </div>

                      {/* Gianmaria Tweak Box */}
                      <div className="rounded-2xl p-3 bg-[#5E5CE6]/10 border border-[#5E5CE6]/25 flex items-start justify-between gap-2.5">
                        <div className="min-w-0">
                          <div className="text-[11px] font-bold uppercase tracking-wider text-[#5E5CE6]">
                            🎯 Adattamento Gianmaria (stessa pentola)
                          </div>
                          <p className="text-xs text-[var(--text-primary)] mt-0.5 leading-relaxed">
                            {recipe.gianmariaTweak}
                          </p>
                          <div className="text-[11px] font-semibold text-[var(--text-secondary)] mt-1 tabular-nums">
                            Stima: {recipe.gianmariaMacros.kcal} kcal ·{" "}
                            {recipe.gianmariaMacros.protein}P ·{" "}
                            {recipe.gianmariaMacros.carbs}C ·{" "}
                            {recipe.gianmariaMacros.fat}G
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() =>
                            addMacroEntry({
                              label: `${label}: ${recipe.title}`,
                              protein: recipe.gianmariaMacros.protein,
                              carbs: recipe.gianmariaMacros.carbs,
                              fat: recipe.gianmariaMacros.fat,
                              kcal: recipe.gianmariaMacros.kcal,
                              source: "chef",
                              recipeId: recipe.id,
                            })
                          }
                          className={`shrink-0 px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1 active:scale-95 transition ${
                            logged
                              ? "bg-[#34C759] text-white"
                              : "bg-[#5E5CE6] text-white"
                          }`}
                        >
                          {logged ? (
                            <>
                              <Check className="w-3.5 h-3.5" /> Fatto
                            </>
                          ) : (
                            <>
                              <Plus className="w-3.5 h-3.5" /> Macro
                            </>
                          )}
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            );
          })}
        </div>
      ) : (
        /* === MACRO EASY TAB === */
        <div className="space-y-4">
          <section className="card-surface p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold">Bilancio di Oggi</h2>
                <p className="text-xs text-[var(--text-secondary)]">
                  Obiettivo orientativo (surplus benvenuto!)
                </p>
              </div>
              <div className="inline-flex rounded-full p-0.5 bg-[var(--bg-subtle)]">
                {(["weekday", "weekend"] as const).map((pid) => (
                  <button
                    key={pid}
                    type="button"
                    onClick={() => setDayMacroProfile(todayIso, pid)}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-semibold ${
                      macroDay.profileId === pid
                        ? "bg-[var(--bg-card)] text-[var(--text-primary)] shadow-xs"
                        : "text-[var(--text-secondary)]"
                    }`}
                  >
                    {pid === "weekday" ? "Feriale" : "Weekend"}
                  </button>
                ))}
              </div>
            </div>

            <MacroRings
              kcal={totals.kcal}
              kcalTarget={target.kcal}
              protein={totals.protein}
              proteinTarget={target.protein}
              carbs={totals.carbs}
              carbsTarget={target.carbs}
              fat={totals.fat}
              fatTarget={target.fat}
            />

            {target.note && (
              <p className="text-xs text-[var(--text-secondary)] bg-[var(--bg-elevated)] p-2.5 rounded-xl leading-relaxed">
                💡 {target.note}
              </p>
            )}
          </section>

          {/* 1-Tap Quick Presets */}
          <section className="card-surface p-4 space-y-2.5">
            <h3 className="text-sm font-bold">Aggiunta Rapida (1 tap)</h3>
            <div className="flex flex-wrap gap-1.5">
              {QUICK_MACROS.map((q) => (
                <button
                  key={q.label}
                  type="button"
                  onClick={() =>
                    addMacroEntry({
                      label: q.label,
                      protein: q.protein,
                      carbs: q.carbs,
                      fat: q.fat,
                      kcal: q.protein * 4 + q.carbs * 4 + q.fat * 9,
                      source: "quick",
                    })
                  }
                  className="px-3 py-1.5 rounded-full bg-[var(--bg-subtle)] text-xs font-semibold flex items-center gap-1 active:scale-95 transition"
                >
                  <Plus className="w-3 h-3 text-[#34C759]" />
                  {q.label}
                </button>
              ))}
            </div>

            {/* Manual rough entry */}
            <form
              onSubmit={handleManualAdd}
              className="pt-2 border-t border-[var(--border-subtle)] space-y-2"
            >
              <div className="text-xs font-semibold text-[var(--text-secondary)]">
                Oppure inserisci a stima
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                <input
                  type="text"
                  placeholder="Pasto"
                  value={manualLabel}
                  onChange={(e) => setManualLabel(e.target.value)}
                  className="col-span-4 px-3 py-2 rounded-xl bg-[var(--bg-subtle)] text-xs outline-none"
                />
                <input
                  type="number"
                  placeholder="Pro (g)"
                  value={manualP}
                  onChange={(e) => setManualP(e.target.value)}
                  className="px-2.5 py-2 rounded-xl bg-[var(--bg-subtle)] text-xs outline-none text-center"
                />
                <input
                  type="number"
                  placeholder="Carbo (g)"
                  value={manualC}
                  onChange={(e) => setManualC(e.target.value)}
                  className="px-2.5 py-2 rounded-xl bg-[var(--bg-subtle)] text-xs outline-none text-center"
                />
                <input
                  type="number"
                  placeholder="Grassi (g)"
                  value={manualF}
                  onChange={(e) => setManualF(e.target.value)}
                  className="px-2.5 py-2 rounded-xl bg-[var(--bg-subtle)] text-xs outline-none text-center"
                />
                <button
                  type="submit"
                  className="px-2.5 py-2 rounded-xl bg-[#007AFF] text-white text-xs font-bold"
                >
                  Aggiungi
                </button>
              </div>
            </form>
          </section>

          {/* Today's Entries */}
          {macroDay.entries.length > 0 && (
            <section className="card-surface p-4 space-y-2">
              <h3 className="text-sm font-bold">
                Registrati oggi ({macroDay.entries.length})
              </h3>
              <div className="space-y-1.5">
                {macroDay.entries.map((entry) => (
                  <div
                    key={entry.id}
                    className="card-elevated px-3 py-2 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold truncate">
                        {entry.label}
                      </div>
                      <div className="text-[11px] text-[var(--text-tertiary)] tabular-nums">
                        {entry.kcal} kcal · {entry.protein}P · {entry.carbs}C ·{" "}
                        {entry.fat}G
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeMacroEntry(entry.id, todayIso)}
                      className="p-1.5 rounded-lg text-[var(--text-tertiary)] hover:text-[#FA114F]"
                      aria-label="Elimina voce"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Raw food equivalents + Supplements */}
          <section className="card-surface p-4 space-y-3">
            <h3 className="text-sm font-bold">Equivalenze Pratiche (dal PT)</h3>
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="card-elevated p-2.5">
                <div className="text-[11px] text-[var(--text-secondary)]">
                  Proteine (~{target.protein}g)
                </div>
                <div className="text-xs font-bold mt-0.5 tabular-nums">
                  ~{Math.round((target.protein / 24) * 100)}g carne/pesce crudo
                </div>
              </div>
              <div className="card-elevated p-2.5">
                <div className="text-[11px] text-[var(--text-secondary)]">
                  Carbo (~{target.carbs}g)
                </div>
                <div className="text-xs font-bold mt-0.5 tabular-nums">
                  ~{Math.round((target.carbs / 79) * 100)}g riso o pasta
                </div>
              </div>
              <div className="card-elevated p-2.5">
                <div className="text-[11px] text-[var(--text-secondary)]">
                  Grassi (~{target.fat}g)
                </div>
                <div className="text-xs font-bold mt-0.5 tabular-nums">
                  ~{target.fat}g olio / {Math.round((target.fat / 55) * 100)}g noci
                </div>
              </div>
            </div>

            <div className="pt-2 border-t border-[var(--border-subtle)]">
              <div className="text-xs font-bold text-[var(--text-secondary)] mb-2">
                Integrazione giornaliera (facoltativa)
              </div>
              <div className="flex flex-wrap gap-1.5">
                {state.supplements
                  .filter((s) => s.active)
                  .map((sup) => {
                    const checked = macroDay.supplementsChecked.includes(sup.id);
                    return (
                      <button
                        key={sup.id}
                        type="button"
                        onClick={() => toggleSupplement(sup.id, todayIso)}
                        className={`px-3 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 transition ${
                          checked
                            ? "bg-[#34C759]/15 text-[#34C759]"
                            : "bg-[var(--bg-subtle)] text-[var(--text-secondary)]"
                        }`}
                      >
                        <Check className="w-3.5 h-3.5" />
                        {sup.name}
                      </button>
                    );
                  })}
              </div>
            </div>
          </section>
        </div>
      )}

      {/* Shopping List Modal */}
      {showShoppingModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center">
          <div className="w-full max-w-xl bg-[var(--bg-canvas)] rounded-t-3xl sm:rounded-3xl max-h-[88vh] flex flex-col overflow-hidden border border-[var(--border-subtle)]">
            <div className="px-4 py-3.5 bg-[var(--bg-card)] border-b border-[var(--border-subtle)] flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold">
                  Lista della Spesa (×{state.athlete.householdSize} persone)
                </h3>
                <p className="text-xs text-[var(--text-secondary)]">
                  Aggregata per l&apos;intera settimana dal piano Chef
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    handleCopyText(
                      formatPlanForWhatsApp(state.chefPlan, allRecipes, "shopping"),
                      "Lista copiata!"
                    )
                  }
                  className="px-3 py-1.5 rounded-full bg-[#007AFF] text-white text-xs font-semibold flex items-center gap-1"
                >
                  <Copy className="w-3.5 h-3.5" />
                  {copiedMsg || "Copia"}
                </button>
                <button
                  type="button"
                  onClick={() => setShowShoppingModal(false)}
                  className="w-8 h-8 rounded-full bg-[var(--bg-subtle)] flex items-center justify-center"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {shoppingGroups.map((grp) => (
                <div key={grp.aisle} className="card-surface p-3.5 space-y-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-[#5E5CE6]">
                    {grp.aisle}
                  </h4>
                  <div className="space-y-1.5">
                    {grp.items.map((item) => {
                      const checked =
                        state.chefPlan.checkedShoppingKeys.includes(item.key);
                      const scaledAmt = Math.round(
                        item.totalAmount * householdScale
                      );
                      return (
                        <button
                          key={item.key}
                          type="button"
                          onClick={() => toggleShoppingItem(item.key)}
                          className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-left text-xs transition ${
                            checked
                              ? "bg-[#34C759]/10 text-[var(--text-tertiary)] line-through"
                              : "bg-[var(--bg-elevated)] text-[var(--text-primary)]"
                          }`}
                        >
                          <span className="font-medium">{item.name}</span>
                          <span className="font-bold tabular-nums shrink-0">
                            {scaledAmt} {item.unit}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Share with Chef Modal */}
      {showShareModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-4">
          <div className="w-full max-w-md card-surface p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold">Invia allo Chef di casa</h3>
              <button
                type="button"
                onClick={() => setShowShareModal(false)}
                className="p-1.5 rounded-full bg-[var(--bg-subtle)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-[var(--text-secondary)]">
              Scegli cosa inviare su WhatsApp o copiare negli appunti per chi
              cucina per tutti e {state.athlete.householdSize}.
            </p>

            {(
              [
                { mode: "day", title: "Menù di Oggi (con dosi ×5)" },
                { mode: "week", title: "Menù di Tutta la Settimana" },
                { mode: "shopping", title: "Lista della Spesa Completa" },
              ] as const
            ).map((opt) => {
              const text = formatPlanForWhatsApp(
                state.chefPlan,
                allRecipes,
                opt.mode,
                selectedDay
              );
              return (
                <div
                  key={opt.mode}
                  className="card-elevated p-3 flex items-center justify-between gap-2"
                >
                  <span className="text-xs font-bold">{opt.title}</span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleCopyText(text, "Copiato!")}
                      className="px-2.5 py-1.5 rounded-xl bg-[var(--bg-card)] text-xs font-semibold border border-[var(--border-subtle)]"
                    >
                      Copia
                    </button>
                    <a
                      href={`https://wa.me/?text=${encodeURIComponent(text)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-2.5 py-1.5 rounded-xl bg-[#34C759] text-white text-xs font-semibold"
                    >
                      WhatsApp
                    </a>
                  </div>
                </div>
              );
            })}

            {copiedMsg && (
              <div className="text-center text-xs font-semibold text-[#34C759]">
                {copiedMsg}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Custom Family Recipe Modal */}
      {showCustomRecipeModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-4">
          <form
            onSubmit={handleSaveCustomRecipe}
            className="w-full max-w-md card-surface p-5 space-y-3 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold">Nuovo Piatto di Casa (×5)</h3>
              <button
                type="button"
                onClick={() => setShowCustomRecipeModal(false)}
                className="p-1.5 rounded-full bg-[var(--bg-subtle)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <input
              type="text"
              placeholder="Nome del piatto (es. Pasta al forno della mamma)"
              value={crTitle}
              onChange={(e) => setCrTitle(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[var(--bg-subtle)] text-sm outline-none"
              required
            />

            <div className="grid grid-cols-3 gap-2">
              <select
                value={crMealType}
                onChange={(e) =>
                  setCrMealType(e.target.value as "pranzo" | "cena" | "entrambi")
                }
                className="px-2.5 py-2 rounded-xl bg-[var(--bg-subtle)] text-xs outline-none"
              >
                <option value="pranzo">Pranzo</option>
                <option value="cena">Cena</option>
                <option value="entrambi">Entrambi</option>
              </select>
              <select
                value={crCategory}
                onChange={(e) => setCrCategory(e.target.value as ChefCategory)}
                className="px-2.5 py-2 rounded-xl bg-[var(--bg-subtle)] text-xs outline-none"
              >
                <option value="carne">Carne</option>
                <option value="pesce">Pesce</option>
                <option value="pasta">Pasta</option>
                <option value="piatto_unico">Piatto Unico</option>
                <option value="vegetariano">Vegetariano</option>
                <option value="weekend">Weekend</option>
              </select>
              <input
                type="number"
                value={crMinutes}
                onChange={(e) => setCrMinutes(Number(e.target.value))}
                placeholder="Min"
                className="px-2.5 py-2 rounded-xl bg-[var(--bg-subtle)] text-xs outline-none text-center"
              />
            </div>

            <textarea
              rows={2}
              placeholder="Ingredienti per 5 (uno per riga)..."
              value={crIngredientsText}
              onChange={(e) => setCrIngredientsText(e.target.value)}
              className="w-full p-2.5 rounded-xl bg-[var(--bg-subtle)] text-xs outline-none resize-none"
            />

            <textarea
              rows={2}
              placeholder="Passaggi rapidi (uno per riga)..."
              value={crStepsText}
              onChange={(e) => setCrStepsText(e.target.value)}
              className="w-full p-2.5 rounded-xl bg-[var(--bg-subtle)] text-xs outline-none resize-none"
            />

            <input
              type="text"
              placeholder="Adattamento per Gianmaria (es. doppia carne + olio EVO)"
              value={crTweak}
              onChange={(e) => setCrTweak(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[var(--bg-subtle)] text-xs outline-none"
            />

            <div className="grid grid-cols-3 gap-2">
              <label className="text-[11px] text-[var(--text-secondary)]">
                Pro (g)
                <input
                  type="number"
                  value={crPro}
                  onChange={(e) => setCrPro(Number(e.target.value))}
                  className="mt-0.5 w-full px-2 py-1.5 rounded-lg bg-[var(--bg-subtle)] text-xs font-bold text-center"
                />
              </label>
              <label className="text-[11px] text-[var(--text-secondary)]">
                Carbo (g)
                <input
                  type="number"
                  value={crCarb}
                  onChange={(e) => setCrCarb(Number(e.target.value))}
                  className="mt-0.5 w-full px-2 py-1.5 rounded-lg bg-[var(--bg-subtle)] text-xs font-bold text-center"
                />
              </label>
              <label className="text-[11px] text-[var(--text-secondary)]">
                Grassi (g)
                <input
                  type="number"
                  value={crFat}
                  onChange={(e) => setCrFat(Number(e.target.value))}
                  className="mt-0.5 w-full px-2 py-1.5 rounded-lg bg-[var(--bg-subtle)] text-xs font-bold text-center"
                />
              </label>
            </div>

            <button
              type="submit"
              className="w-full py-3 rounded-2xl bg-[#007AFF] text-white font-bold text-sm"
            >
              Salva Ricetta di Casa
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
