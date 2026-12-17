"use client";

import React, { useMemo, useState } from "react";
import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  MoreHorizontal,
  Plus,
  RefreshCw,
  ShoppingCart,
  Sparkles,
  Trash2,
} from "lucide-react";
import {
  buildShoppingList,
  DAY_ORDER,
  formatPlanForWhatsApp,
  getTodayDayKey,
} from "@/data/chef-recipes";
import { getTodayIso } from "@/lib/rpe";
import { useAppStore } from "@/lib/store";
import { BottomSheet } from "@/components/BottomSheet";
import { MacroRings } from "@/components/MacroRings";
import type { ChefCategory, DayKey, GroceryAisle } from "@/types/app";

type SubMode = "chef" | "macros";
type FilterKey = "tutti" | "veloce" | "alto_proteico" | ChefCategory;

const FILTER_OPTIONS: Array<{ key: FilterKey; label: string }> = [
  { key: "tutti", label: "Variato (Tutti)" },
  { key: "veloce", label: "Veloce ≤25 min" },
  { key: "alto_proteico", label: "Alto Proteico" },
  { key: "pesce", label: "Pesce" },
  { key: "carne", label: "Carne" },
  { key: "pasta", label: "Pasta" },
  { key: "vegetariano", label: "Vegetariano" },
  { key: "weekend", label: "Weekend" },
];

const QUICK_MACROS = [
  { label: "Colazione Proteica", sub: "40P · 45C · 18G", protein: 40, carbs: 45, fat: 18 },
  { label: "Shake Whey + Frutta Secca", sub: "35P · 10C · 16G", protein: 35, carbs: 10, fat: 16 },
  { label: "Pre / Post Allenamento", sub: "35P · 55C · 5G", protein: 35, carbs: 55, fat: 5 },
  { label: "+25g Proteine", sub: "25P · 0C · 2G", protein: 25, carbs: 0, fat: 2 },
  { label: "+40g Carboidrati", sub: "0P · 40C · 0G", protein: 0, carbs: 40, fat: 0 },
  { label: "+15g Grassi / Olio", sub: "0P · 0C · 15G", protein: 0, carbs: 0, fat: 15 },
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
  const [expandedRecipeKey, setExpandedRecipeKey] = useState<string | null>(null);
  const [showShoppingSheet, setShowShoppingSheet] = useState(false);
  const [showChefActionsSheet, setShowChefActionsSheet] = useState(false);
  const [showCustomRecipeSheet, setShowCustomRecipeSheet] = useState(false);
  const [showMacroSheet, setShowMacroSheet] = useState(false);
  const [showEquivalents, setShowEquivalents] = useState(false);
  const [copiedMsg, setCopiedMsg] = useState<string | null>(null);

  // Manual macro state
  const [manualLabel, setManualLabel] = useState("");
  const [manualP, setManualP] = useState("");
  const [manualC, setManualC] = useState("");
  const [manualF, setManualF] = useState("");

  // Custom recipe state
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

  const householdSize = state.athlete.householdSize || 5;
  const householdScale = householdSize / 5;

  const loggedRecipeIds = new Set(
    macroDay.entries.map((e) => e.recipeId).filter(Boolean)
  );

  const handleCopyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedMsg(label);
      setTimeout(() => setCopiedMsg(null), 2000);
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
    setShowMacroSheet(false);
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
        unit: "q.b.",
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
      tags: ["casa"],
      ingredientsFor5:
        ingredientsFor5.length > 0
          ? ingredientsFor5
          : [{ name: "Ingredienti di casa", amount: 5, unit: "porz.", aisle: "Altro" }],
      chefSteps: chefSteps.length > 0 ? chefSteps : ["Preparazione di casa."],
      gianmariaTweak:
        crTweak.trim() ||
        "Prendi una porzione abbondante della componente proteica + olio EVO.",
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
    setShowCustomRecipeSheet(false);
  };

  return (
    <div className="space-y-5">
      {/* Header + Segmented Control */}
      <header className="pt-1 space-y-3.5">
        <div className="flex items-end justify-between gap-2">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-tertiary)]">
              Cucina per {householdSize} · Macro Easy
            </p>
            <h1 className="text-[28px] font-bold tracking-tight leading-tight mt-0.5">
              Chef & Dieta
            </h1>
          </div>

          {subMode === "chef" && (
            <div className="flex items-center gap-2 pb-0.5">
              <button
                type="button"
                onClick={() => setShowShoppingSheet(true)}
                aria-label="Lista spesa"
                className="h-9 px-3.5 rounded-full card-surface text-xs font-semibold text-[var(--text-primary)] flex items-center gap-1.5 active:scale-95 transition"
              >
                <ShoppingCart className="w-3.5 h-3.5 text-[#34C759]" />
                Spesa
              </button>
              <button
                type="button"
                onClick={() => setShowChefActionsSheet(true)}
                aria-label="Opzioni Chef e WhatsApp"
                className="w-9 h-9 rounded-full card-surface flex items-center justify-center text-[var(--text-primary)] active:scale-95 transition"
              >
                <MoreHorizontal className="w-5 h-5" />
              </button>
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 p-1 rounded-2xl bg-[var(--bg-subtle)]">
          <button
            type="button"
            onClick={() => setSubMode("chef")}
            className={`py-2 rounded-xl text-xs font-semibold transition ${
              subMode === "chef"
                ? "bg-[var(--bg-card)] text-[var(--text-primary)] shadow-xs"
                : "text-[var(--text-secondary)]"
            }`}
          >
            Chef ×{householdSize}
          </button>
          <button
            type="button"
            onClick={() => setSubMode("macros")}
            className={`py-2 rounded-xl text-xs font-semibold transition tabular-nums ${
              subMode === "macros"
                ? "bg-[var(--bg-card)] text-[var(--text-primary)] shadow-xs"
                : "text-[var(--text-secondary)]"
            }`}
          >
            Macro ({Math.round(totals.kcal)} kcal)
          </button>
        </div>
      </header>

      {subMode === "chef" ? (
        <div className="space-y-4">
          {/* Minimal iOS 7-Day Strip */}
          <div className="flex items-center justify-between gap-1">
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
                  className="flex-1 flex flex-col items-center gap-1 py-1"
                >
                  <span className="text-[11px] font-medium text-[var(--text-tertiary)]">
                    {d.short.slice(0, 1)}
                  </span>
                  <span
                    className={`w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold transition ${
                      active
                        ? "bg-[var(--text-primary)] text-[var(--bg-canvas)]"
                        : isToday
                        ? "bg-[var(--accent-primary)]/15 text-[var(--accent-primary)]"
                        : "text-[var(--text-secondary)]"
                    }`}
                  >
                    {d.short.slice(0, 2)}
                  </span>
                </button>
              );
            })}
          </div>

          {showFullWeek && (
            <div className="flex items-center justify-between px-1">
              <span className="text-xs font-semibold text-[var(--text-secondary)]">
                Vista completa 7 giorni
              </span>
              <button
                type="button"
                onClick={() => setShowFullWeek(false)}
                className="text-xs font-semibold text-[var(--accent-primary)]"
              >
                Torna al giorno
              </button>
            </div>
          )}

          {/* Editorial Meal Cards */}
          {(showFullWeek
            ? DAY_ORDER
            : DAY_ORDER.filter((d) => d.key === selectedDay)
          ).map((d) => {
            const slot = state.chefPlan.days[d.key];
            const pranzo = slot ? recipeMap.get(slot.pranzoRecipeId) : undefined;
            const cena = slot ? recipeMap.get(slot.cenaRecipeId) : undefined;

            return (
              <div key={d.key} className="space-y-3.5">
                {showFullWeek && (
                  <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--text-tertiary)] px-1 pt-1">
                    {d.label}
                  </h2>
                )}

                {[
                  { meal: "pranzo" as const, label: "Pranzo", recipe: pranzo },
                  { meal: "cena" as const, label: "Cena", recipe: cena },
                ].map(({ meal, label, recipe }) => {
                  if (!recipe) return null;
                  const cardKey = `${d.key}-${meal}`;
                  const expanded = expandedRecipeKey === cardKey;
                  const logged = loggedRecipeIds.has(recipe.id);

                  return (
                    <article
                      key={cardKey}
                      className="card-surface p-5 space-y-4"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-bold uppercase tracking-wider text-[var(--accent-warm)]">
                            {label} · {recipe.prepMinutes} min
                          </span>
                          <span className="text-[var(--text-tertiary)] tabular-nums">
                            ~{recipe.gianmariaMacros.kcal} kcal ·{" "}
                            {recipe.gianmariaMacros.protein}P
                          </span>
                        </div>
                        <h3 className="text-[18px] font-bold leading-snug tracking-tight">
                          {recipe.title}
                        </h3>
                      </div>

                      {/* Clean single-block ingredients summary */}
                      <p className="text-[13px] text-[var(--text-secondary)] leading-relaxed">
                        <span className="font-semibold text-[var(--text-primary)]">
                          Per {householdSize}:{" "}
                        </span>
                        {recipe.ingredientsFor5
                          .map(
                            (ing) =>
                              `${ing.name} ${Math.round(
                                ing.amount * householdScale
                              )}${ing.unit}`
                          )
                          .join(" · ")}
                      </p>

                      {/* Gianmaria Tweak — calm, distinct accent strip */}
                      <div className="pl-3 border-l-2 border-[#5E5CE6] space-y-0.5">
                        <div className="text-[11px] font-bold uppercase tracking-wider text-[#5E5CE6]">
                          Adattamento Gianmaria
                        </div>
                        <p className="text-[13px] text-[var(--text-primary)] leading-relaxed">
                          {recipe.gianmariaTweak}
                        </p>
                      </div>

                      {/* Expandable Steps */}
                      {expanded && (
                        <ol className="space-y-1.5 text-[13px] text-[var(--text-secondary)] list-decimal list-inside pt-1 border-t border-[var(--border-subtle)]">
                          {recipe.chefSteps.map((st, idx) => (
                            <li key={idx} className="leading-relaxed">
                              {st}
                            </li>
                          ))}
                        </ol>
                      )}

                      {/* Only 2 clean actions + subtle steps toggle */}
                      <div className="flex items-center justify-between gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedRecipeKey(expanded ? null : cardKey)
                          }
                          className="text-xs font-semibold text-[var(--text-secondary)] flex items-center gap-1"
                        >
                          Ricetta
                          {expanded ? (
                            <ChevronUp className="w-3.5 h-3.5" />
                          ) : (
                            <ChevronDown className="w-3.5 h-3.5" />
                          )}
                        </button>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => swapChefMeal(d.key, meal)}
                            className="h-9 px-3.5 rounded-full bg-[var(--bg-subtle)] text-xs font-semibold text-[var(--text-primary)] flex items-center gap-1.5 active:scale-95 transition"
                          >
                            <RefreshCw className="w-3.5 h-3.5" />
                            Cambia
                          </button>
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
                            className={`h-9 px-3.5 rounded-full text-xs font-semibold flex items-center gap-1 active:scale-95 transition ${
                              logged
                                ? "bg-[#34C759]/15 text-[#34C759]"
                                : "bg-[var(--ghisa-accent)] text-[var(--ghisa-on-accent)]"
                            }`}
                          >
                            {logged ? (
                              <>
                                <Check className="w-3.5 h-3.5" /> Segnato
                              </>
                            ) : (
                              <>
                                <Plus className="w-3.5 h-3.5" /> Macro
                              </>
                            )}
                          </button>
                        </div>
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
          <section className="card-surface p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[17px] font-bold tracking-tight">Oggi</h2>
              <div className="inline-flex rounded-full p-0.5 bg-[var(--bg-subtle)]">
                {(["weekday", "weekend"] as const).map((pid) => (
                  <button
                    key={pid}
                    type="button"
                    onClick={() => setDayMacroProfile(todayIso, pid)}
                    className={`px-3 py-1 rounded-full text-[11px] font-semibold transition ${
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

            <button
              type="button"
              onClick={() => setShowMacroSheet(true)}
              className="w-full h-12 rounded-2xl bg-[var(--ghisa-accent)] text-[var(--ghisa-on-accent)] font-semibold text-sm flex items-center justify-center gap-1.5 active:scale-[0.98] transition"
            >
              <Plus className="w-4 h-4" />
              Registra Pasto o Macro
            </button>
          </section>

          {/* Today's Entries */}
          {macroDay.entries.length > 0 && (
            <section className="space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-tertiary)] px-1">
                Registrati oggi ({macroDay.entries.length})
              </h3>
              <div className="ios-grouped">
                {macroDay.entries.map((entry) => (
                  <div
                    key={entry.id}
                    className="ios-row px-4 py-3 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold truncate">
                        {entry.label}
                      </div>
                      <div className="text-xs text-[var(--text-tertiary)] tabular-nums">
                        {entry.kcal} kcal · {entry.protein}P · {entry.carbs}C ·{" "}
                        {entry.fat}G
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeMacroEntry(entry.id, todayIso)}
                      className="p-2 text-[var(--text-tertiary)] hover:text-[#FA114F]"
                      aria-label="Rimuovi"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Compact Collapsible Equivalents & Supplements */}
          <section className="card-surface overflow-hidden">
            <button
              type="button"
              onClick={() => setShowEquivalents((v) => !v)}
              className="w-full px-5 py-4 flex items-center justify-between text-left"
            >
              <span className="text-sm font-semibold">
                Equivalenze a crudo & Integratori
              </span>
              {showEquivalents ? (
                <ChevronUp className="w-4 h-4 text-[var(--text-tertiary)]" />
              ) : (
                <ChevronDown className="w-4 h-4 text-[var(--text-tertiary)]" />
              )}
            </button>

            {showEquivalents && (
              <div className="px-5 pb-5 space-y-4 border-t border-[var(--border-subtle)] pt-3">
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="card-elevated p-3">
                    <div className="text-[11px] text-[var(--text-tertiary)]">
                      Proteine
                    </div>
                    <div className="text-xs font-bold mt-0.5 tabular-nums">
                      ~{Math.round((target.protein / 24) * 100)}g carne/pesce
                    </div>
                  </div>
                  <div className="card-elevated p-3">
                    <div className="text-[11px] text-[var(--text-tertiary)]">
                      Carbo
                    </div>
                    <div className="text-xs font-bold mt-0.5 tabular-nums">
                      ~{Math.round((target.carbs / 79) * 100)}g pasta/riso
                    </div>
                  </div>
                  <div className="card-elevated p-3">
                    <div className="text-[11px] text-[var(--text-tertiary)]">
                      Grassi
                    </div>
                    <div className="text-xs font-bold mt-0.5 tabular-nums">
                      ~{target.fat}g olio EVO
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  {state.supplements
                    .filter((s) => s.active)
                    .map((sup) => {
                      const checked = macroDay.supplementsChecked.includes(
                        sup.id
                      );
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
            )}
          </section>
        </div>
      )}

      {/* Chef Actions BottomSheet (WhatsApp, Copy, Regenerate, Custom Dish, 7-Day View) */}
      <BottomSheet
        open={showChefActionsSheet}
        title="Menu & Azioni Chef"
        subtitle={`Condividi o rigenera il piano per ${householdSize} persone`}
        onClose={() => setShowChefActionsSheet(false)}
      >
        <div className="space-y-5">
          {/* WhatsApp / Copy */}
          <div className="space-y-2">
            <div className="text-xs font-bold uppercase tracking-wider text-[var(--text-tertiary)]">
              Invia allo Chef
            </div>
            <div className="ios-grouped">
              {(
                [
                  { mode: "day", title: "Menù di Oggi" },
                  { mode: "week", title: "Menù Settimana Intera" },
                  { mode: "shopping", title: "Lista della Spesa ×5" },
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
                    className="ios-row px-4 py-3 flex items-center justify-between gap-2"
                  >
                    <span className="text-sm font-medium">{opt.title}</span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleCopyText(text, "Copiato!")}
                        className="px-3 py-1.5 rounded-full bg-[var(--bg-subtle)] text-xs font-semibold"
                      >
                        Copia
                      </button>
                      <a
                        href={`https://wa.me/?text=${encodeURIComponent(text)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3.5 py-2 rounded-full bg-[var(--ghisa-accent)] text-[var(--ghisa-on-accent)] text-[14px] font-bold"
                      >
                        WhatsApp
                      </a>
                    </div>
                  </div>
                );
              })}
            </div>
            {copiedMsg && (
              <div className="text-center text-xs font-semibold text-[#34C759]">
                {copiedMsg}
              </div>
            )}
          </div>

          {/* Regenerate week with focus */}
          <div className="space-y-2">
            <div className="text-xs font-bold uppercase tracking-wider text-[var(--text-tertiary)]">
              Rigenera Settimana con Stile
            </div>
            <div className="flex flex-wrap gap-1.5">
              {FILTER_OPTIONS.map((f) => (
                <button
                  key={f.key}
                  type="button"
                  onClick={() => {
                    regenerateChefPlan(f.key === "tutti" ? undefined : f.key);
                    setShowChefActionsSheet(false);
                  }}
                  className="px-3.5 py-2 rounded-full bg-[var(--bg-subtle)] text-xs font-semibold flex items-center gap-1 active:scale-95 transition"
                >
                  <Sparkles className="w-3 h-3 text-[#5E5CE6]" />
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {/* Extra tools */}
          <div className="grid grid-cols-2 gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                setShowFullWeek((w) => !w);
                setShowChefActionsSheet(false);
              }}
              className="h-11 rounded-2xl bg-[var(--bg-subtle)] text-xs font-semibold"
            >
              {showFullWeek ? "Vista Giorno" : "Vista 7 Giorni"}
            </button>
            <button
              type="button"
              onClick={() => {
                setShowChefActionsSheet(false);
                setShowCustomRecipeSheet(true);
              }}
              className="h-11 rounded-2xl bg-[var(--ghisa-accent)] text-[var(--ghisa-on-accent)] text-xs font-semibold"
            >
              + Piatto di Casa
            </button>
          </div>
        </div>
      </BottomSheet>

      {/* Shopping List BottomSheet */}
      <BottomSheet
        open={showShoppingSheet}
        title={`Lista Spesa (×${householdSize})`}
        subtitle="Aggregata per l'intera settimana"
        onClose={() => setShowShoppingSheet(false)}
        headerAction={
          <button
            type="button"
            onClick={() =>
              handleCopyText(
                formatPlanForWhatsApp(state.chefPlan, allRecipes, "shopping"),
                "Copiata!"
              )
            }
            className="h-8 px-3 rounded-full bg-[var(--ghisa-accent)] text-[var(--ghisa-on-accent)] text-xs font-semibold flex items-center gap-1"
          >
            <Copy className="w-3 h-3" />
            {copiedMsg || "Copia"}
          </button>
        }
      >
        <div className="space-y-4">
          {shoppingGroups.map((grp) => (
            <div key={grp.aisle} className="space-y-1.5">
              <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--text-tertiary)] px-1">
                {grp.aisle}
              </h4>
              <div className="ios-grouped">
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
                      className={`ios-row w-full px-4 py-3 flex items-center justify-between gap-2 text-left text-sm transition ${
                        checked
                          ? "text-[var(--text-tertiary)] line-through"
                          : "text-[var(--text-primary)]"
                      }`}
                    >
                      <span>{item.name}</span>
                      <span className="font-semibold tabular-nums shrink-0 text-xs text-[var(--text-secondary)]">
                        {scaledAmt} {item.unit}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </BottomSheet>

      {/* Quick Macro Entry Sheet */}
      <BottomSheet
        open={showMacroSheet}
        title="Registra Macro"
        subtitle="Preset 1-tap o inserimento veloce a stima"
        onClose={() => setShowMacroSheet(false)}
      >
        <div className="space-y-4">
          <div className="ios-grouped">
            {QUICK_MACROS.map((q) => (
              <button
                key={q.label}
                type="button"
                onClick={() => {
                  addMacroEntry({
                    label: q.label,
                    protein: q.protein,
                    carbs: q.carbs,
                    fat: q.fat,
                    kcal: q.protein * 4 + q.carbs * 4 + q.fat * 9,
                    source: "quick",
                  });
                  setShowMacroSheet(false);
                }}
                className="ios-row w-full px-4 py-3 flex items-center justify-between text-left active:bg-[var(--bg-elevated)]"
              >
                <div>
                  <div className="text-sm font-semibold">{q.label}</div>
                  <div className="text-xs text-[var(--text-tertiary)] tabular-nums">
                    {q.sub}
                  </div>
                </div>
                <Plus className="w-4 h-4 text-[var(--accent-primary)]" />
              </button>
            ))}
          </div>

          <form onSubmit={handleManualAdd} className="space-y-2.5">
            <div className="text-xs font-semibold text-[var(--text-secondary)]">
              Stima manuale
            </div>
            <input
              type="text"
              placeholder="Nome pasto"
              value={manualLabel}
              onChange={(e) => setManualLabel(e.target.value)}
              className="w-full h-11 px-3.5 rounded-xl bg-[var(--bg-elevated)] outline-none"
            />
            <div className="grid grid-cols-3 gap-2">
              <input
                type="number"
                inputMode="numeric"
                placeholder="Pro (g)"
                value={manualP}
                onChange={(e) => setManualP(e.target.value)}
                className="h-11 px-2 rounded-xl bg-[var(--bg-elevated)] text-center outline-none"
              />
              <input
                type="number"
                inputMode="numeric"
                placeholder="Carbo (g)"
                value={manualC}
                onChange={(e) => setManualC(e.target.value)}
                className="h-11 px-2 rounded-xl bg-[var(--bg-elevated)] text-center outline-none"
              />
              <input
                type="number"
                inputMode="numeric"
                placeholder="Grassi (g)"
                value={manualF}
                onChange={(e) => setManualF(e.target.value)}
                className="h-11 px-2 rounded-xl bg-[var(--bg-elevated)] text-center outline-none"
              />
            </div>
            <button
              type="submit"
              className="w-full h-12 rounded-2xl bg-[var(--ghisa-accent)] text-[var(--ghisa-on-accent)] font-semibold text-sm"
            >
              Salva
            </button>
          </form>
        </div>
      </BottomSheet>

      {/* Custom Family Recipe Sheet */}
      <BottomSheet
        open={showCustomRecipeSheet}
        title={`Nuovo Piatto di Casa (×${householdSize})`}
        onClose={() => setShowCustomRecipeSheet(false)}
      >
        <form onSubmit={handleSaveCustomRecipe} className="space-y-3">
          <input
            type="text"
            placeholder="Nome del piatto"
            value={crTitle}
            onChange={(e) => setCrTitle(e.target.value)}
            className="w-full h-11 px-3.5 rounded-xl bg-[var(--bg-elevated)] outline-none"
            required
          />
          <div className="grid grid-cols-3 gap-2">
            <select
              value={crMealType}
              onChange={(e) =>
                setCrMealType(e.target.value as "pranzo" | "cena" | "entrambi")
              }
              className="h-11 px-2.5 rounded-xl bg-[var(--bg-elevated)] outline-none"
            >
              <option value="pranzo">Pranzo</option>
              <option value="cena">Cena</option>
              <option value="entrambi">Entrambi</option>
            </select>
            <select
              value={crCategory}
              onChange={(e) => setCrCategory(e.target.value as ChefCategory)}
              className="h-11 px-2.5 rounded-xl bg-[var(--bg-elevated)] outline-none"
            >
              <option value="carne">Carne</option>
              <option value="pesce">Pesce</option>
              <option value="pasta">Pasta</option>
              <option value="piatto_unico">Unico</option>
              <option value="vegetariano">Veg</option>
              <option value="weekend">Weekend</option>
            </select>
            <input
              type="number"
              value={crMinutes}
              onChange={(e) => setCrMinutes(Number(e.target.value))}
              placeholder="Min"
              className="h-11 px-2 rounded-xl bg-[var(--bg-elevated)] text-center outline-none"
            />
          </div>
          <textarea
            rows={2}
            placeholder="Ingredienti per 5 (uno per riga)..."
            value={crIngredientsText}
            onChange={(e) => setCrIngredientsText(e.target.value)}
            className="w-full p-3 rounded-xl bg-[var(--bg-elevated)] outline-none resize-none"
          />
          <textarea
            rows={2}
            placeholder="Passaggi rapidi (uno per riga)..."
            value={crStepsText}
            onChange={(e) => setCrStepsText(e.target.value)}
            className="w-full p-3 rounded-xl bg-[var(--bg-elevated)] outline-none resize-none"
          />
          <input
            type="text"
            placeholder="Adattamento Gianmaria (stessa pentola)"
            value={crTweak}
            onChange={(e) => setCrTweak(e.target.value)}
            className="w-full h-11 px-3.5 rounded-xl bg-[var(--bg-elevated)] outline-none"
          />
          <div className="grid grid-cols-3 gap-2">
            <label className="text-xs text-[var(--text-secondary)]">
              Pro (g)
              <input
                type="number"
                value={crPro}
                onChange={(e) => setCrPro(Number(e.target.value))}
                className="mt-1 w-full h-11 rounded-xl bg-[var(--bg-elevated)] font-bold text-center outline-none"
              />
            </label>
            <label className="text-xs text-[var(--text-secondary)]">
              Carbo (g)
              <input
                type="number"
                value={crCarb}
                onChange={(e) => setCrCarb(Number(e.target.value))}
                className="mt-1 w-full h-11 rounded-xl bg-[var(--bg-elevated)] font-bold text-center outline-none"
              />
            </label>
            <label className="text-xs text-[var(--text-secondary)]">
              Grassi (g)
              <input
                type="number"
                value={crFat}
                onChange={(e) => setCrFat(Number(e.target.value))}
                className="mt-1 w-full h-11 rounded-xl bg-[var(--bg-elevated)] font-bold text-center outline-none"
              />
            </label>
          </div>
          <button
            type="submit"
            className="w-full h-12 rounded-2xl bg-[var(--ghisa-accent)] text-[var(--ghisa-on-accent)] font-semibold text-sm"
          >
            Salva Piatto
          </button>
        </form>
      </BottomSheet>
    </div>
  );
}
