"use client";

import React, { useMemo, useState } from "react";
import {
  BookOpen,
  ChevronRight,
  Cloud,
  Download,
  LogOut,
  Plus,
  RefreshCw,
  Scale,
  Sliders,
  Smartphone,
  Upload,
  Volume2,
  VolumeX,
} from "lucide-react";
import { useAppStore } from "@/lib/store";
import {
  formatDateShortIt,
  formatItalianNumber,
  formatWeightWithUnit,
  fromDisplayWeight,
  splitExerciseTitle,
  toDisplayWeight,
} from "@/lib/format";
import { KG_TO_LB } from "@/lib/tokens";
import { BottomSheet } from "@/components/BottomSheet";
import { ExerciseLibraryModal } from "@/components/ExerciseLibraryModal";
import {
  GhisaSequentialBarChart,
  type GhisaBarDatum,
} from "@/components/ghisa/GhisaBarChart";
import { GhisaButton } from "@/components/ghisa/Primitives";
import type { WeightUnit } from "@/types/app";

type WindowWeeks = 4 | 8 | 12;

export function ProgressiView() {
  const {
    state,
    syncStatus,
    syncError,
    lastSyncedAt,
    userEmail,
    supabaseEnabled,
    setUnit,
    setSoundEnabled,
    updateMacroProfiles,
    updateHouseholdSize,
    addWeighIn,
    signInWithPassword,
    signUpWithPassword,
    signOut,
    forceSyncNow,
    exportBackupJson,
    importBackupJson,
  } = useAppStore();

  const unit = state.unit;
  const [windowWeeks, setWindowWeeks] = useState<WindowWeeks>(8);
  const [selectedExerciseId, setSelectedExerciseId] = useState<string>("");
  const [showLibrary, setShowLibrary] = useState(false);
  const [showCloudSheet, setShowCloudSheet] = useState(false);
  const [showMacrosSheet, setShowMacrosSheet] = useState(false);
  const [showWeightSheet, setShowWeightSheet] = useState(false);
  const [showInstallSheet, setShowInstallSheet] = useState(false);

  const [weightInput, setWeightInput] = useState(
    formatItalianNumber(toDisplayWeight(state.athlete.weightKg || 80, unit), 1)
  );
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authMsg, setAuthMsg] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [backupMsg, setBackupMsg] = useState<string | null>(null);

  const cutoffMs = useMemo(
    () => Date.now() - windowWeeks * 7 * 86400 * 1000,
    [windowWeeks]
  );

  // Workouts inside the 4 / 8 / 12 week window, chronological
  const filteredWorkouts = useMemo(() => {
    return [...state.workoutLogs]
      .filter((w) => (Date.parse(w.completedAt) || 0) >= cutoffMs)
      .sort((a, b) => Date.parse(a.completedAt) - Date.parse(b.completedAt));
  }, [state.workoutLogs, cutoffMs]);

  // All exercises ever logged (so user can inspect across windows cleanly)
  const loggedExercises = useMemo(() => {
    const map = new Map<string, string>();
    for (const w of state.workoutLogs) {
      for (const ex of w.exercises) {
        if (ex.sets.some((s) => s.completed && !s.isWarmup && s.weight > 0)) {
          map.set(ex.exerciseId, ex.exerciseName);
        }
      }
    }
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [state.workoutLogs]);

  const activeExChartId = selectedExerciseId || loggedExercises[0]?.id || "";

  // 1. Carico massimo per sessione (in active unit)
  const maxLoadSeries: GhisaBarDatum[] = useMemo(() => {
    if (!activeExChartId) return [];
    const pts: GhisaBarDatum[] = [];
    for (const w of filteredWorkouts) {
      const ex = w.exercises.find((e) => e.exerciseId === activeExChartId);
      if (!ex) continue;
      const done = ex.sets.filter(
        (s) => s.completed && !s.isWarmup && s.weight > 0
      );
      if (done.length === 0) continue;
      const maxKg = Math.max(...done.map((s) => s.weight));
      const dt = new Date(w.completedAt);
      pts.push({
        key: `${w.id}-load`,
        label: dt.toLocaleDateString("it-IT", {
          day: "2-digit",
          month: "2-digit",
        }),
        sublabel: `${formatDateShortIt(w.completedAt)} · ${w.sessionTitle}`,
        value: toDisplayWeight(maxKg, unit),
      });
    }
    return pts;
  }, [filteredWorkouts, activeExChartId, unit]);

  // 2. 1RM stimato (e1RM) per sessione
  const e1rmSeries: GhisaBarDatum[] = useMemo(() => {
    if (!activeExChartId) return [];
    const pts: GhisaBarDatum[] = [];
    for (const w of filteredWorkouts) {
      const ex = w.exercises.find((e) => e.exerciseId === activeExChartId);
      if (!ex) continue;
      const done = ex.sets.filter(
        (s) => s.completed && !s.isWarmup && s.e1rm && s.e1rm > 0
      );
      if (done.length === 0) continue;
      const bestKg = Math.max(...done.map((s) => s.e1rm || 0));
      const dt = new Date(w.completedAt);
      pts.push({
        key: `${w.id}-e1rm`,
        label: dt.toLocaleDateString("it-IT", {
          day: "2-digit",
          month: "2-digit",
        }),
        sublabel: `${formatDateShortIt(w.completedAt)} · ${w.sessionTitle}`,
        value: toDisplayWeight(bestKg, unit),
      });
    }
    return pts;
  }, [filteredWorkouts, activeExChartId, unit]);

  // 3. Volume totale per sessione (tonnage in kg/lb)
  const volumeSeries: GhisaBarDatum[] = useMemo(() => {
    return filteredWorkouts
      .filter((w) => w.totalTonnage > 0)
      .map((w) => {
        const dt = new Date(w.completedAt);
        const val =
          unit === "kg"
            ? w.totalTonnage
            : Math.round(w.totalTonnage * KG_TO_LB);
        return {
          key: `${w.id}-vol`,
          label: dt.toLocaleDateString("it-IT", {
            day: "2-digit",
            month: "2-digit",
          }),
          sublabel: `${formatDateShortIt(w.completedAt)} · ${w.sessionTitle} (${
            w.completedSets
          } serie)`,
          value: val,
        };
      });
  }, [filteredWorkouts, unit]);

  // 4. Peso corporeo nel periodo 4/8/12 settimane
  const bodyWeightSeries: GhisaBarDatum[] = useMemo(() => {
    return [...state.weighIns]
      .filter((wi) => (Date.parse(wi.date) || 0) >= cutoffMs)
      .sort((a, b) => Date.parse(a.date) - Date.parse(b.date))
      .map((wi) => {
        const dt = new Date(wi.date);
        return {
          key: wi.id,
          label: dt.toLocaleDateString("it-IT", {
            day: "2-digit",
            month: "2-digit",
          }),
          sublabel: formatDateShortIt(wi.date),
          value: toDisplayWeight(wi.weightKg, unit),
        };
      });
  }, [state.weighIns, cutoffMs, unit]);

  const handleDownloadBackup = () => {
    const json = exportBackupJson();
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `gfit-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const ok = importBackupJson(String(reader.result || ""));
      setBackupMsg(ok ? "Backup ripristinato!" : "File JSON non valido.");
      setTimeout(() => setBackupMsg(null), 3000);
    };
    reader.readAsText(file);
  };

  const handleAuth = async (mode: "login" | "signup") => {
    setAuthLoading(true);
    setAuthMsg(null);
    const err =
      mode === "login"
        ? await signInWithPassword(email, password)
        : await signUpWithPassword(email, password);
    setAuthLoading(false);
    setAuthMsg(
      err ||
        (mode === "signup"
          ? "Account creato! Conferma l'email poi accedi."
          : "Accesso effettuato! Sincronizzazione attiva.")
    );
  };

  const cloudStatusLabel = !supabaseEnabled
    ? "Locale"
    : userEmail
    ? syncStatus === "synced"
      ? "Sincronizzato"
      : syncStatus === "syncing"
      ? "Sync…"
      : "Offline"
    : "Accedi";

  return (
    <div className="space-y-5">
      {/* Header */}
      <header className="pt-1 space-y-3">
        <div>
          <p className="text-[14px] font-semibold uppercase tracking-wider text-[var(--ghisa-text-muted)]">
            Andamento & Impostazioni
          </p>
          <h1 className="font-display text-[44px] uppercase leading-none mt-1">
            Progressi
          </h1>
        </div>

        {/* 4 / 8 / 12 week period filter */}
        <div
          role="tablist"
          aria-label="Finestra temporale grafici"
          className="grid grid-cols-3 gap-1.5 p-1 rounded-[20px] bg-[var(--ghisa-surface)] border border-[var(--ghisa-border)]"
        >
          {([4, 8, 12] as const).map((w) => {
            const active = windowWeeks === w;
            return (
              <button
                key={w}
                type="button"
                role="tab"
                aria-selected={active}
                aria-label={`${w} settimane`}
                onClick={() => setWindowWeeks(w)}
                className={`ghisa-pressable min-h-[48px] px-2 rounded-[16px] font-display text-[20px] uppercase tracking-wide ${
                  active
                    ? "bg-[var(--ghisa-accent)] text-[var(--ghisa-on-accent)]"
                    : "text-[var(--ghisa-text-muted)]"
                }`}
              >
                {w} sett.
              </button>
            );
          })}
        </div>
      </header>

      {/* Exercise picker (applies to Carico massimo & 1RM stimato) */}
      {loggedExercises.length > 0 && (
        <div className="space-y-1.5">
          <label
            htmlFor="progress-exercise-select"
            className="text-[14px] font-semibold uppercase tracking-wider text-[var(--ghisa-text-muted)] px-1 block"
          >
            Esercizio selezionato
          </label>
          <select
            id="progress-exercise-select"
            value={activeExChartId}
            onChange={(e) => setSelectedExerciseId(e.target.value)}
            className="w-full min-h-[52px] px-4 rounded-[20px] bg-[var(--ghisa-surface)] border border-[var(--ghisa-border-strong)] text-[16px] font-semibold text-[var(--ghisa-text)] outline-none"
          >
            {loggedExercises.map((ex) => (
              <option key={ex.id} value={ex.id}>
                {splitExerciseTitle(ex.name).headline}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* CHART 1: Carico Massimo */}
      <section className="ghisa-card p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-[26px] uppercase leading-none">
            Carico massimo
          </h2>
          <span className="text-[14px] font-semibold uppercase text-[var(--ghisa-text-muted)]">
            {unit} · {windowWeeks} sett.
          </span>
        </div>

        <GhisaSequentialBarChart
          key={`load-${activeExChartId}-${windowWeeks}`}
          data={maxLoadSeries}
          unitLabel={unit}
          decimals={1}
          ariaLabel="Grafico carico massimo per sessione"
          emptyTitle="Nessun carico registrato nel periodo"
          emptyDescription="Completa una sessione con serie lavorative per vedere la progressione del carico massimo."
        />
      </section>

      {/* CHART 2: 1RM Stimato (with declared formula!) */}
      <section className="ghisa-card p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-[26px] uppercase leading-none">
            1RM stimato
          </h2>
          <span className="text-[14px] font-semibold uppercase text-[var(--ghisa-text-muted)]">
            {unit} · {windowWeeks} sett.
          </span>
        </div>

        <GhisaSequentialBarChart
          key={`e1rm-${activeExChartId}-${windowWeeks}`}
          data={e1rmSeries}
          unitLabel={unit}
          decimals={1}
          ariaLabel="Grafico 1RM stimato per sessione"
          emptyTitle="Nessuna stima 1RM nel periodo"
          emptyDescription="Registra almeno una serie con carico e ripetizioni per calcolare il tuo 1RM stimato nel tempo."
        />

        {/* Explicit formula declaration per specification */}
        <div className="p-3.5 rounded-[16px] bg-[var(--ghisa-bg)] border border-[var(--ghisa-border)] text-[14px] text-[var(--ghisa-text-muted)] leading-snug">
          <strong className="text-[var(--ghisa-text)]">Formula 1RM:</strong>{" "}
          Tabella % RPE (arrotondata a 2,5 kg); oltre 12 rip. usa{" "}
          <span className="text-[var(--ghisa-text)]">
            Epley corretta RPE = peso × (1 + (rip + (10 − RPE)) / 30)
          </span>
          .
        </div>
      </section>

      {/* CHART 3: Volume Totale */}
      <section className="ghisa-card p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-[26px] uppercase leading-none">
            Volume per sessione
          </h2>
          <span className="text-[14px] font-semibold uppercase text-[var(--ghisa-text-muted)]">
            {unit} · {windowWeeks} sett.
          </span>
        </div>

        <GhisaSequentialBarChart
          key={`vol-${windowWeeks}`}
          data={volumeSeries}
          unitLabel={unit}
          decimals={0}
          useGrouping
          ariaLabel="Grafico volume totale per sessione"
          emptyTitle="Nessun volume registrato nel periodo"
          emptyDescription="Il tonnellaggio (carico × ripetizioni delle serie lavorative) apparirà qui dopo la prima sessione."
        />
      </section>

      {/* CHART 4: Peso Corporeo */}
      <section className="ghisa-card p-5 space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Scale
              className="w-5 h-5 text-[var(--ghisa-accent)] shrink-0"
              aria-hidden="true"
            />
            <h2 className="font-display text-[26px] uppercase leading-none truncate">
              Peso corporeo
            </h2>
          </div>
          <button
            type="button"
            onClick={() => {
              setWeightInput(
                formatItalianNumber(
                  toDisplayWeight(state.athlete.weightKg || 80, unit),
                  1
                )
              );
              setShowWeightSheet(true);
            }}
            className="ghisa-pressable min-h-[48px] px-4 rounded-full bg-[var(--ghisa-accent)] text-[var(--ghisa-on-accent)] text-[14px] font-bold flex items-center gap-1 shrink-0"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            Registra
          </button>
        </div>

        <div className="flex items-baseline justify-between gap-2 text-[14px] text-[var(--ghisa-text-muted)]">
          <span>Ultimo valore registrato</span>
          <span className="font-display text-[28px] leading-none text-[var(--ghisa-text)]">
            {formatWeightWithUnit(state.athlete.weightKg || 80, unit)}
          </span>
        </div>

        <GhisaSequentialBarChart
          key={`bw-${windowWeeks}-${state.weighIns.length}`}
          data={bodyWeightSeries}
          unitLabel={unit}
          decimals={1}
          ariaLabel="Grafico andamento peso corporeo"
          emptyTitle="Nessuna pesata nel periodo"
          emptyDescription="Tocca «Registra» quando vuoi salvare il peso corporeo: il grafico si aggiornerà automaticamente."
        />
      </section>

      {/* SETTINGS & DATA */}
      <section className="space-y-2.5" aria-label="Impostazioni">
        <h2 className="text-[14px] font-bold uppercase tracking-wider text-[var(--ghisa-text-muted)] px-1">
          Impostazioni & Dati
        </h2>

        <div className="ios-grouped">
          {/* Unit selector: kg / lb */}
          <div className="ios-row px-4 py-3.5 flex items-center justify-between gap-3">
            <span className="text-[16px] font-semibold">Unità di misura</span>
            <div className="inline-flex rounded-[16px] p-1 bg-[var(--ghisa-bg)] border border-[var(--ghisa-border-strong)]">
              {(["kg", "lb"] as WeightUnit[]).map((u) => (
                <button
                  key={u}
                  type="button"
                  onClick={() => setUnit(u)}
                  aria-pressed={unit === u}
                  className={`ghisa-pressable min-h-[40px] px-4 rounded-[12px] font-display text-[18px] uppercase ${
                    unit === u
                      ? "bg-[var(--ghisa-accent)] text-[var(--ghisa-on-accent)]"
                      : "text-[var(--ghisa-text-muted)]"
                  }`}
                >
                  {u}
                </button>
              ))}
            </div>
          </div>

          {/* Sound on rest complete */}
          <button
            type="button"
            onClick={() => setSoundEnabled(!state.soundEnabled)}
            aria-pressed={state.soundEnabled}
            className="ios-row w-full min-h-[60px] px-4 py-3.5 flex items-center justify-between text-left active:bg-[var(--ghisa-surface-pressed)]"
          >
            <div className="flex items-center gap-3">
              {state.soundEnabled ? (
                <Volume2
                  className="w-5 h-5 text-[var(--ghisa-accent)]"
                  aria-hidden="true"
                />
              ) : (
                <VolumeX
                  className="w-5 h-5 text-[var(--ghisa-text-muted)]"
                  aria-hidden="true"
                />
              )}
              <span className="text-[16px] font-semibold">
                Suono a fine pausa
              </span>
            </div>
            <span className="text-[14px] font-bold uppercase text-[var(--ghisa-accent)]">
              {state.soundEnabled ? "Attivo" : "Muto"}
            </span>
          </button>

          {/* Cloud Sync */}
          <button
            type="button"
            onClick={() => setShowCloudSheet(true)}
            className="ios-row w-full min-h-[60px] px-4 py-3.5 flex items-center justify-between text-left active:bg-[var(--ghisa-surface-pressed)]"
          >
            <div className="flex items-center gap-3 min-w-0">
              <Cloud
                className="w-5 h-5 text-[var(--ghisa-accent)] shrink-0"
                aria-hidden="true"
              />
              <div className="min-w-0">
                <div className="text-[16px] font-semibold">Cloud Supabase</div>
                {userEmail && (
                  <div className="text-[14px] text-[var(--ghisa-text-muted)] truncate">
                    {userEmail}
                  </div>
                )}
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <span className="text-[14px] font-semibold text-[var(--ghisa-text-muted)]">
                {cloudStatusLabel}
              </span>
              <ChevronRight
                className="w-5 h-5 text-[var(--ghisa-text-muted)]"
                aria-hidden="true"
              />
            </div>
          </button>

          {/* Macro & Household */}
          <button
            type="button"
            onClick={() => setShowMacrosSheet(true)}
            className="ios-row w-full min-h-[60px] px-4 py-3.5 flex items-center justify-between text-left active:bg-[var(--ghisa-surface-pressed)]"
          >
            <div className="flex items-center gap-3">
              <Sliders
                className="w-5 h-5 text-[var(--ghisa-text-muted)]"
                aria-hidden="true"
              />
              <span className="text-[16px] font-semibold">
                Target Macro & Persone ({state.athlete.householdSize})
              </span>
            </div>
            <ChevronRight
              className="w-5 h-5 text-[var(--ghisa-text-muted)]"
              aria-hidden="true"
            />
          </button>

          {/* Exercise Library */}
          <button
            type="button"
            onClick={() => setShowLibrary(true)}
            className="ios-row w-full min-h-[60px] px-4 py-3.5 flex items-center justify-between text-left active:bg-[var(--ghisa-surface-pressed)]"
          >
            <div className="flex items-center gap-3">
              <BookOpen
                className="w-5 h-5 text-[var(--ghisa-accent)]"
                aria-hidden="true"
              />
              <span className="text-[16px] font-semibold">Parco esercizi</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-[14px] font-bold tabular-nums text-[var(--ghisa-text-muted)]">
                {state.exercises.length}
              </span>
              <ChevronRight
                className="w-5 h-5 text-[var(--ghisa-text-muted)]"
                aria-hidden="true"
              />
            </div>
          </button>

          {/* iPhone Install Guide */}
          <button
            type="button"
            onClick={() => setShowInstallSheet(true)}
            className="ios-row w-full min-h-[60px] px-4 py-3.5 flex items-center justify-between text-left active:bg-[var(--ghisa-surface-pressed)]"
          >
            <div className="flex items-center gap-3">
              <Smartphone
                className="w-5 h-5 text-[var(--ghisa-text-muted)]"
                aria-hidden="true"
              />
              <span className="text-[16px] font-semibold">
                Installa su iPhone
              </span>
            </div>
            <ChevronRight
              className="w-5 h-5 text-[var(--ghisa-text-muted)]"
              aria-hidden="true"
            />
          </button>
        </div>

        {/* Backup Export / Import */}
        <div className="grid grid-cols-2 gap-2.5 pt-1">
          <GhisaButton
            variant="secondary"
            size="md"
            onClick={handleDownloadBackup}
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            Esporta JSON
          </GhisaButton>
          <label className="ghisa-pressable min-h-[48px] px-4 rounded-[24px] bg-[var(--ghisa-surface)] border-2 border-[var(--ghisa-border-strong)] text-[16px] font-semibold flex items-center justify-center gap-2 cursor-pointer">
            <Upload className="w-4 h-4" aria-hidden="true" />
            Importa JSON
            <input
              type="file"
              accept="application/json"
              onChange={handleImportFile}
              className="hidden"
            />
          </label>
        </div>
        {backupMsg && (
          <p className="text-center text-[14px] font-bold text-[var(--ghisa-accent)]">
            {backupMsg}
          </p>
        )}
      </section>

      {/* Body Weight Sheet */}
      <BottomSheet
        open={showWeightSheet}
        title="Registra peso corporeo"
        subtitle={`Inserisci il valore in ${unit} (puoi usare la virgola)`}
        onClose={() => setShowWeightSheet(false)}
      >
        <div className="space-y-4">
          <input
            type="text"
            inputMode="decimal"
            aria-label={`Peso corporeo in ${unit}`}
            value={weightInput}
            onChange={(e) => setWeightInput(e.target.value)}
            className="w-full h-[64px] rounded-[20px] bg-[var(--ghisa-bg)] border border-[var(--ghisa-border-strong)] text-center font-display text-[42px] text-[var(--ghisa-text)] outline-none"
          />
          <GhisaButton
            variant="primary"
            size="lg"
            fullWidth
            onClick={() => {
              const parsed = Number(weightInput.replace(",", "."));
              if (Number.isFinite(parsed) && parsed > 0) {
                addWeighIn(fromDisplayWeight(parsed, unit));
                setShowWeightSheet(false);
              }
            }}
          >
            Salva peso
          </GhisaButton>
        </div>
      </BottomSheet>

      {/* Cloud Supabase Sheet */}
      <BottomSheet
        open={showCloudSheet}
        title="Cloud Sync Supabase"
        subtitle={
          supabaseEnabled
            ? "Sincronizza automaticamente tra iPhone e PC"
            : "Salvataggio locale offline attivo"
        }
        onClose={() => setShowCloudSheet(false)}
      >
        {supabaseEnabled ? (
          userEmail ? (
            <div className="space-y-4">
              <div className="p-4 rounded-[20px] bg-[var(--ghisa-bg)] border border-[var(--ghisa-border)] space-y-1">
                <div className="text-[16px] font-bold">{userEmail}</div>
                <div className="text-[14px] text-[var(--ghisa-accent)] font-semibold">
                  Stato: {cloudStatusLabel}
                  {lastSyncedAt &&
                    ` · ${new Date(lastSyncedAt).toLocaleTimeString("it-IT", {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}`}
                </div>
                {syncError && (
                  <p className="text-[14px] text-[var(--ghisa-danger)] pt-1">
                    {syncError}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <GhisaButton
                  variant="primary"
                  size="md"
                  onClick={forceSyncNow}
                >
                  <RefreshCw className="w-4 h-4" aria-hidden="true" />
                  Sincronizza
                </GhisaButton>
                <GhisaButton variant="danger" size="md" onClick={signOut}>
                  <LogOut className="w-4 h-4" aria-hidden="true" />
                  Esci
                </GhisaButton>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <input
                type="email"
                placeholder="Email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full min-h-[48px] px-4 rounded-[16px] bg-[var(--ghisa-bg)] border border-[var(--ghisa-border-strong)] outline-none"
              />
              <input
                type="password"
                placeholder="Password (min. 6 caratteri)"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full min-h-[48px] px-4 rounded-[16px] bg-[var(--ghisa-bg)] border border-[var(--ghisa-border-strong)] outline-none"
              />
              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <GhisaButton
                  variant="primary"
                  size="md"
                  disabled={authLoading}
                  onClick={() => handleAuth("login")}
                >
                  Accedi
                </GhisaButton>
                <GhisaButton
                  variant="secondary"
                  size="md"
                  disabled={authLoading}
                  onClick={() => handleAuth("signup")}
                >
                  Registrati
                </GhisaButton>
              </div>
              {authMsg && (
                <p className="text-[14px] font-semibold text-[var(--ghisa-accent)]">
                  {authMsg}
                </p>
              )}
            </div>
          )
        ) : (
          <div className="space-y-3 text-[15px] text-[var(--ghisa-text-muted)] leading-relaxed">
            <p>
              L&apos;app funziona completamente offline e salva ogni serie sul
              dispositivo.
            </p>
            <p>
              Configurando <code>NEXT_PUBLIC_SUPABASE_URL</code> e{" "}
              <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code> attiverai anche la
              sincronizzazione cloud tra dispositivi.
            </p>
          </div>
        )}
      </BottomSheet>

      {/* Macros & Household Sheet */}
      <BottomSheet
        open={showMacrosSheet}
        title="Target Macro & Famiglia"
        onClose={() => setShowMacrosSheet(false)}
      >
        <div className="space-y-4">
          <div className="p-4 rounded-[20px] bg-[var(--ghisa-bg)] border border-[var(--ghisa-border)] flex items-center justify-between gap-3">
            <div>
              <div className="text-[16px] font-semibold">Persone a tavola</div>
              <div className="text-[14px] text-[var(--ghisa-text-muted)]">
                Scala ricette e lista spesa
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="Riduci persone"
                onClick={() =>
                  updateHouseholdSize((state.athlete.householdSize || 5) - 1)
                }
                className="ghisa-pressable w-12 h-12 rounded-full bg-[var(--ghisa-surface)] border border-[var(--ghisa-border-strong)] font-display text-[24px]"
              >
                −
              </button>
              <span className="font-display text-[28px] w-8 text-center">
                {state.athlete.householdSize}
              </span>
              <button
                type="button"
                aria-label="Aumenta persone"
                onClick={() =>
                  updateHouseholdSize((state.athlete.householdSize || 5) + 1)
                }
                className="ghisa-pressable w-12 h-12 rounded-full bg-[var(--ghisa-surface)] border border-[var(--ghisa-border-strong)] font-display text-[24px]"
              >
                +
              </button>
            </div>
          </div>

          {(["weekday", "weekend"] as const).map((pid) => {
            const prof = state.macroProfiles[pid];
            return (
              <div
                key={pid}
                className="p-4 rounded-[20px] bg-[var(--ghisa-bg)] border border-[var(--ghisa-border)] space-y-3"
              >
                <div className="flex items-center justify-between text-[15px] font-bold">
                  <span>{prof.label}</span>
                  <span className="font-display text-[22px] text-[var(--ghisa-accent)]">
                    {prof.kcal} kcal
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { k: "protein", lbl: "Pro (g)" },
                      { k: "carbs", lbl: "Carbo (g)" },
                      { k: "fat", lbl: "Grassi (g)" },
                    ] as const
                  ).map(({ k, lbl }) => (
                    <label
                      key={k}
                      className="text-[14px] text-[var(--ghisa-text-muted)]"
                    >
                      {lbl}
                      <input
                        type="number"
                        value={prof[k]}
                        onChange={(e) => {
                          const val = Number(e.target.value) || 0;
                          const next = { ...prof, [k]: val };
                          next.kcal =
                            next.protein * 4 + next.carbs * 4 + next.fat * 9;
                          updateMacroProfiles({
                            ...state.macroProfiles,
                            [pid]: next,
                          });
                        }}
                        className="mt-1 w-full min-h-[48px] rounded-[14px] bg-[var(--ghisa-surface)] border border-[var(--ghisa-border-strong)] text-center font-bold tabular-nums outline-none"
                      />
                    </label>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </BottomSheet>

      {/* iPhone PWA Install Sheet */}
      <BottomSheet
        open={showInstallSheet}
        title="Installa G-Fit su iPhone"
        onClose={() => setShowInstallSheet(false)}
      >
        <ol className="space-y-3 text-[15px] text-[var(--ghisa-text-muted)] list-decimal list-inside leading-relaxed">
          <li>
            Apri l&apos;app in <strong className="text-[var(--ghisa-text)]">Safari</strong> sul tuo
            iPhone.
          </li>
          <li>
            Tocca <strong className="text-[var(--ghisa-text)]">Condividi</strong> (icona quadrato con
            freccia in basso).
          </li>
          <li>
            Seleziona{" "}
            <strong className="text-[var(--ghisa-text)]">Aggiungi alla schermata Home</strong> per
            usarla a schermo intero e offline in palestra.
          </li>
        </ol>
      </BottomSheet>

      <ExerciseLibraryModal
        open={showLibrary}
        onClose={() => setShowLibrary(false)}
      />
    </div>
  );
}
