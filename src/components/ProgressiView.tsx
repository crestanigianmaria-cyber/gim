"use client";

import React, { useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  BookOpen,
  ChevronRight,
  Cloud,
  Download,
  LogOut,
  RefreshCw,
  Scale,
  Sliders,
  Smartphone,
  Upload,
} from "lucide-react";
import { calculateWeeklyVolume } from "@/lib/rpe";
import { useAppStore } from "@/lib/store";
import { BottomSheet } from "@/components/BottomSheet";
import { ExerciseLibraryModal } from "@/components/ExerciseLibraryModal";
import type { ThemeMode } from "@/types/app";

export function ProgressiView() {
  const {
    state,
    mounted,
    syncStatus,
    syncError,
    lastSyncedAt,
    userEmail,
    supabaseEnabled,
    setTheme,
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

  const [selectedExerciseId, setSelectedExerciseId] = useState<string>("");
  const [showLibrary, setShowLibrary] = useState(false);
  const [showCloudSheet, setShowCloudSheet] = useState(false);
  const [showMacrosSheet, setShowMacrosSheet] = useState(false);
  const [showWeightSheet, setShowWeightSheet] = useState(false);
  const [showInstallSheet, setShowInstallSheet] = useState(false);

  const [weightInput, setWeightInput] = useState(
    String(state.athlete.weightKg || 80)
  );
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authMsg, setAuthMsg] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [backupMsg, setBackupMsg] = useState<string | null>(null);

  const loggedExercises = useMemo(() => {
    const map = new Map<string, string>();
    for (const w of state.workoutLogs) {
      for (const ex of w.exercises) {
        if (ex.sets.some((s) => s.completed && s.e1rm)) {
          map.set(ex.exerciseId, ex.exerciseName);
        }
      }
    }
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [state.workoutLogs]);

  const activeExChartId = selectedExerciseId || loggedExercises[0]?.id || "";

  const e1rmSeries = useMemo(() => {
    if (!activeExChartId) return [];
    const pts: Array<{ date: string; e1rm: number }> = [];
    const chrono = [...state.workoutLogs].reverse();
    for (const w of chrono) {
      const ex = w.exercises.find((e) => e.exerciseId === activeExChartId);
      if (!ex) continue;
      const done = ex.sets.filter((s) => s.completed && s.e1rm);
      if (done.length === 0) continue;
      const best = Math.max(...done.map((s) => s.e1rm || 0));
      pts.push({
        date: new Date(w.completedAt).toLocaleDateString("it-IT", {
          day: "2-digit",
          month: "2-digit",
        }),
        e1rm: best,
      });
    }
    return pts;
  }, [state.workoutLogs, activeExChartId]);

  const activeMc =
    state.microcycles.find((m) => m.id === state.activeMicrocycleId) ||
    state.microcycles[0];

  const volumeData = useMemo(
    () =>
      activeMc
        ? calculateWeeklyVolume(activeMc)
            .slice(0, 7)
            .map((v) => ({
              muscle: v.muscle.replace("Deltoide ", "Delt. "),
              sets: v.sets,
            }))
        : [],
    [activeMc]
  );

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
          ? "Account creato! Se richiesta, conferma l'email poi accedi."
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
      <header className="pt-1">
        <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-tertiary)]">
          Andamento & Impostazioni
        </p>
        <h1 className="text-[28px] font-bold tracking-tight leading-tight mt-0.5">
          Progressi
        </h1>
      </header>

      {/* Strength Progression Card */}
      <section className="card-surface p-5 space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-[17px] font-bold tracking-tight">Forza (e1RM)</h2>
          {loggedExercises.length > 0 && (
            <select
              value={activeExChartId}
              onChange={(e) => setSelectedExerciseId(e.target.value)}
              className="max-w-[180px] h-9 px-2.5 rounded-xl bg-[var(--bg-subtle)] text-xs font-semibold outline-none truncate"
            >
              {loggedExercises.map((ex) => (
                <option key={ex.id} value={ex.id}>
                  {ex.name}
                </option>
              ))}
            </select>
          )}
        </div>

        {mounted && e1rmSeries.length > 0 ? (
          <div className="h-48 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={e1rmSeries}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.14} />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} domain={["auto", "auto"]} />
                <Tooltip />
                <Line
                  type="monotone"
                  dataKey="e1rm"
                  name="e1RM (kg)"
                  stroke="#007AFF"
                  strokeWidth={2.5}
                  dot={{ r: 3.5 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <div className="space-y-3">
            <p className="text-xs text-[var(--text-secondary)]">
              Completa una sessione in Palestra per visualizzare il grafico nel
              tempo. 1RM di partenza dal tuo protocollo:
            </p>
            <div className="grid grid-cols-2 gap-2">
              {state.athlete.referenceLifts
                .filter((r) => r.e1rm)
                .map((r) => (
                  <div key={r.pattern} className="card-elevated px-3 py-2.5">
                    <div className="text-[11px] text-[var(--text-tertiary)]">
                      {r.pattern}
                    </div>
                    <div className="text-sm font-bold tabular-nums mt-0.5">
                      {r.e1rm} kg
                    </div>
                  </div>
                ))}
            </div>
          </div>
        )}
      </section>

      {/* Weekly Volume Bar Chart */}
      <section className="card-surface p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-[17px] font-bold tracking-tight">
            Volume · {activeMc?.shortLabel}
          </h2>
          <span className="text-xs text-[var(--text-tertiary)]">Serie/sett</span>
        </div>
        {mounted && volumeData.length > 0 && (
          <div className="h-44 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={volumeData}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.12} />
                <XAxis dataKey="muscle" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar
                  dataKey="sets"
                  name="Serie"
                  fill="#5E5CE6"
                  radius={[6, 6, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>

      {/* Recent Workouts */}
      {state.workoutLogs.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--text-tertiary)] px-1">
            Ultime Sessioni
          </h2>
          <div className="ios-grouped">
            {state.workoutLogs.slice(0, 5).map((w) => (
              <div
                key={w.id}
                className="ios-row px-4 py-3 flex items-center justify-between gap-2"
              >
                <div>
                  <div className="text-sm font-semibold">
                    {w.microcycleLabel} · {w.sessionTitle}
                  </div>
                  <div className="text-xs text-[var(--text-tertiary)]">
                    {new Date(w.completedAt).toLocaleDateString("it-IT", {
                      day: "numeric",
                      month: "short",
                    })}{" "}
                    · {w.durationMinutes} min · {w.completedSets} serie
                  </div>
                </div>
                <span className="text-xs font-bold tabular-nums text-[#34C759]">
                  {w.totalTonnage} kg
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* iOS Grouped Settings List */}
      <section className="space-y-2">
        <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--text-tertiary)] px-1">
          Impostazioni & Cloud
        </h2>

        <div className="ios-grouped">
          {/* Cloud Sync */}
          <button
            type="button"
            onClick={() => setShowCloudSheet(true)}
            className="ios-row w-full px-4 py-3.5 flex items-center justify-between text-left active:bg-[var(--bg-elevated)]"
          >
            <div className="flex items-center gap-3">
              <Cloud className="w-5 h-5 text-[var(--accent-primary)]" />
              <div>
                <div className="text-sm font-semibold">Cloud Supabase</div>
                {userEmail && (
                  <div className="text-xs text-[var(--text-tertiary)] truncate max-w-[180px]">
                    {userEmail}
                  </div>
                )}
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <span
                className={`text-xs font-semibold ${
                  syncStatus === "synced"
                    ? "text-[#34C759]"
                    : syncStatus === "offline"
                    ? "text-[#FF9500]"
                    : "text-[var(--text-secondary)]"
                }`}
              >
                {cloudStatusLabel}
              </span>
              <ChevronRight className="w-4 h-4 text-[var(--text-tertiary)]" />
            </div>
          </button>

          {/* Theme inline selector */}
          <div className="ios-row px-4 py-3.5 flex items-center justify-between gap-2">
            <span className="text-sm font-semibold">Aspetto</span>
            <div className="inline-flex rounded-full p-0.5 bg-[var(--bg-subtle)]">
              {(
                [
                  { key: "light", label: "Chiaro" },
                  { key: "dark", label: "Scuro" },
                  { key: "system", label: "Auto" },
                ] as Array<{ key: ThemeMode; label: string }>
              ).map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setTheme(t.key)}
                  className={`px-3 py-1 rounded-full text-xs font-semibold transition ${
                    state.theme === t.key
                      ? "bg-[var(--bg-card)] text-[var(--text-primary)] shadow-xs"
                      : "text-[var(--text-secondary)]"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {/* Macro & Household */}
          <button
            type="button"
            onClick={() => setShowMacrosSheet(true)}
            className="ios-row w-full px-4 py-3.5 flex items-center justify-between text-left active:bg-[var(--bg-elevated)]"
          >
            <div className="flex items-center gap-3">
              <Sliders className="w-5 h-5 text-[#5E5CE6]" />
              <span className="text-sm font-semibold">
                Target Macro & Persone ({state.athlete.householdSize})
              </span>
            </div>
            <ChevronRight className="w-4 h-4 text-[var(--text-tertiary)]" />
          </button>

          {/* Optional Weight */}
          <button
            type="button"
            onClick={() => setShowWeightSheet(true)}
            className="ios-row w-full px-4 py-3.5 flex items-center justify-between text-left active:bg-[var(--bg-elevated)]"
          >
            <div className="flex items-center gap-3">
              <Scale className="w-5 h-5 text-[#FF9500]" />
              <span className="text-sm font-semibold">Peso (facoltativo)</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-semibold tabular-nums text-[var(--text-secondary)]">
                {state.athlete.weightKg} kg
              </span>
              <ChevronRight className="w-4 h-4 text-[var(--text-tertiary)]" />
            </div>
          </button>

          {/* Exercise Library */}
          <button
            type="button"
            onClick={() => setShowLibrary(true)}
            className="ios-row w-full px-4 py-3.5 flex items-center justify-between text-left active:bg-[var(--bg-elevated)]"
          >
            <div className="flex items-center gap-3">
              <BookOpen className="w-5 h-5 text-[#34C759]" />
              <span className="text-sm font-semibold">Parco Esercizi</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-semibold tabular-nums text-[var(--text-secondary)]">
                {state.exercises.length}
              </span>
              <ChevronRight className="w-4 h-4 text-[var(--text-tertiary)]" />
            </div>
          </button>

          {/* iPhone Install Guide */}
          <button
            type="button"
            onClick={() => setShowInstallSheet(true)}
            className="ios-row w-full px-4 py-3.5 flex items-center justify-between text-left active:bg-[var(--bg-elevated)]"
          >
            <div className="flex items-center gap-3">
              <Smartphone className="w-5 h-5 text-[var(--text-secondary)]" />
              <span className="text-sm font-semibold">Installa su iPhone</span>
            </div>
            <ChevronRight className="w-4 h-4 text-[var(--text-tertiary)]" />
          </button>
        </div>

        {/* Backup row */}
        <div className="flex items-center gap-2 pt-1">
          <button
            type="button"
            onClick={handleDownloadBackup}
            className="flex-1 h-11 rounded-2xl card-surface text-xs font-semibold flex items-center justify-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" /> Esporta JSON
          </button>
          <label className="flex-1 h-11 rounded-2xl card-surface text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer">
            <Upload className="w-3.5 h-3.5" /> Importa JSON
            <input
              type="file"
              accept="application/json"
              onChange={handleImportFile}
              className="hidden"
            />
          </label>
        </div>
        {backupMsg && (
          <p className="text-center text-xs font-semibold text-[#34C759]">
            {backupMsg}
          </p>
        )}
      </section>

      {/* Cloud Supabase Sheet */}
      <BottomSheet
        open={showCloudSheet}
        title="Cloud Sync Supabase"
        subtitle={
          supabaseEnabled
            ? "Sincronizza automaticamente tra iPhone e PC"
            : "Configura le variabili su Vercel per attivare il Cloud"
        }
        onClose={() => setShowCloudSheet(false)}
      >
        {supabaseEnabled ? (
          userEmail ? (
            <div className="space-y-4">
              <div className="card-elevated p-4 space-y-1">
                <div className="text-sm font-bold">{userEmail}</div>
                <div className="text-xs text-[#34C759] font-medium">
                  Stato: {cloudStatusLabel}
                  {lastSyncedAt &&
                    ` · ${new Date(lastSyncedAt).toLocaleTimeString("it-IT", {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}`}
                </div>
                {syncError && (
                  <p className="text-xs text-[#FA114F] pt-1">
                    Dettaglio errore: {syncError}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={forceSyncNow}
                  className="h-11 rounded-2xl bg-[var(--accent-primary)] text-white text-xs font-semibold flex items-center justify-center gap-1.5"
                >
                  <RefreshCw className="w-3.5 h-3.5" /> Sincronizza Ora
                </button>
                <button
                  type="button"
                  onClick={signOut}
                  className="h-11 rounded-2xl bg-[var(--bg-subtle)] text-[#FA114F] text-xs font-semibold flex items-center justify-center gap-1.5"
                >
                  <LogOut className="w-3.5 h-3.5" /> Esci
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <input
                type="email"
                placeholder="Email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl bg-[var(--bg-elevated)] outline-none"
              />
              <input
                type="password"
                placeholder="Password (min. 6 caratteri)"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl bg-[var(--bg-elevated)] outline-none"
              />
              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  disabled={authLoading}
                  onClick={() => handleAuth("login")}
                  className="h-12 rounded-2xl bg-[var(--accent-primary)] text-white text-sm font-semibold"
                >
                  Accedi
                </button>
                <button
                  type="button"
                  disabled={authLoading}
                  onClick={() => handleAuth("signup")}
                  className="h-12 rounded-2xl bg-[var(--bg-subtle)] text-sm font-semibold"
                >
                  Registrati
                </button>
              </div>
              {authMsg && (
                <p className="text-xs font-medium text-[var(--accent-primary)]">
                  {authMsg}
                </p>
              )}
            </div>
          )
        ) : (
          <div className="space-y-3 text-sm text-[var(--text-secondary)] leading-relaxed">
            <p>
              Le variabili <code>NEXT_PUBLIC_SUPABASE_URL</code> e{" "}
              <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code> non sono presenti in
              questo ambiente locale: l&apos;app salva comunque tutto sul
              dispositivo.
            </p>
            <p>
              Su <strong>Vercel</strong> (dopo aver inserito le 2 variabili
              nelle Environment Variables del progetto), questa schermata
              mostrerà subito il login Supabase per sincronizzare iPhone e PC.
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
          <div className="card-elevated p-4 flex items-center justify-between">
            <div>
              <div className="text-sm font-semibold">Persone a tavola</div>
              <div className="text-xs text-[var(--text-tertiary)]">
                Scala ricette e lista spesa
              </div>
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() =>
                  updateHouseholdSize((state.athlete.householdSize || 5) - 1)
                }
                className="w-9 h-9 rounded-full bg-[var(--bg-card)] font-bold"
              >
                -
              </button>
              <span className="text-base font-bold tabular-nums w-6 text-center">
                {state.athlete.householdSize}
              </span>
              <button
                type="button"
                onClick={() =>
                  updateHouseholdSize((state.athlete.householdSize || 5) + 1)
                }
                className="w-9 h-9 rounded-full bg-[var(--bg-card)] font-bold"
              >
                +
              </button>
            </div>
          </div>

          {(["weekday", "weekend"] as const).map((pid) => {
            const prof = state.macroProfiles[pid];
            return (
              <div key={pid} className="card-elevated p-4 space-y-2.5">
                <div className="flex items-center justify-between text-sm font-bold">
                  <span>{prof.label}</span>
                  <span className="text-[#FA114F] tabular-nums">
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
                      className="text-[11px] text-[var(--text-secondary)]"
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
                        className="mt-1 w-full h-10 rounded-xl bg-[var(--bg-card)] text-center font-bold tabular-nums outline-none"
                      />
                    </label>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </BottomSheet>

      {/* Optional Weight Sheet */}
      <BottomSheet
        open={showWeightSheet}
        title="Aggiorna Peso"
        subtitle="Solo quando ti va — nessun promemoria giornaliero"
        onClose={() => setShowWeightSheet(false)}
      >
        <div className="space-y-4">
          <input
            type="number"
            step="0.1"
            inputMode="decimal"
            value={weightInput}
            onChange={(e) => setWeightInput(e.target.value)}
            className="w-full h-12 rounded-2xl bg-[var(--bg-elevated)] text-center text-xl font-bold tabular-nums outline-none"
          />
          <button
            type="button"
            onClick={() => {
              addWeighIn(Number(weightInput));
              setShowWeightSheet(false);
            }}
            className="w-full h-12 rounded-2xl bg-[var(--accent-primary)] text-white font-semibold text-sm"
          >
            Salva Peso
          </button>
        </div>
      </BottomSheet>

      {/* iPhone PWA Install Sheet */}
      <BottomSheet
        open={showInstallSheet}
        title="Installa G-Fit su iPhone"
        onClose={() => setShowInstallSheet(false)}
      >
        <ol className="space-y-3 text-sm text-[var(--text-secondary)] list-decimal list-inside leading-relaxed">
          <li>
            Apri l&apos;URL pubblico Vercel in <strong>Safari</strong> sul tuo
            iPhone.
          </li>
          <li>
            Tocca <strong>Condividi</strong> (icona quadrato con freccia in
            basso).
          </li>
          <li>
            Seleziona <strong>Aggiungi alla schermata Home</strong> e poi apri
            l&apos;icona <strong>G-Fit</strong>: funzionerà a schermo intero
            come un&apos;app nativa.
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
