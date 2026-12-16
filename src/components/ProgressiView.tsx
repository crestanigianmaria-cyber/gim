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
  Cloud,
  Download,
  LogOut,
  RefreshCw,
  Scale,
  Smartphone,
  Upload,
} from "lucide-react";
import { calculateWeeklyVolume } from "@/lib/rpe";
import { useAppStore } from "@/lib/store";
import { ExerciseLibraryModal } from "@/components/ExerciseLibraryModal";
import type { ThemeMode } from "@/types/app";

export function ProgressiView() {
  const {
    state,
    mounted,
    syncStatus,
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

  // Optional weight update
  const [weightInput, setWeightInput] = useState(
    String(state.athlete.weightKg || 80)
  );
  const [weightSavedMsg, setWeightSavedMsg] = useState(false);

  // Cloud auth form
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authMsg, setAuthMsg] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);

  // Backup import
  const [backupMsg, setBackupMsg] = useState<string | null>(null);

  // Logged exercises for e1RM chart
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
    const pts: Array<{ date: string; e1rm: number; tonnage: number }> = [];
    const chrono = [...state.workoutLogs].reverse();
    for (const w of chrono) {
      const ex = w.exercises.find((e) => e.exerciseId === activeExChartId);
      if (!ex) continue;
      const done = ex.sets.filter((s) => s.completed && s.e1rm);
      if (done.length === 0) continue;
      const best = Math.max(...done.map((s) => s.e1rm || 0));
      const ton = done.reduce((a, s) => a + s.weight * s.reps, 0);
      pts.push({
        date: new Date(w.completedAt).toLocaleDateString("it-IT", {
          day: "2-digit",
          month: "2-digit",
        }),
        e1rm: best,
        tonnage: Math.round(ton),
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
        ? calculateWeeklyVolume(activeMc).slice(0, 8).map((v) => ({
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
          ? "Account creato! Controlla l'email se è attiva la conferma."
          : "Accesso riuscito!")
    );
  };

  return (
    <div className="space-y-4">
      <header className="pt-1 flex items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Progressi</h1>
          <p className="text-xs text-[var(--text-secondary)]">
            Forza, volume settimanale e impostazioni cloud
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowLibrary(true)}
          className="px-3 py-1.5 rounded-full card-surface text-xs font-semibold text-[#007AFF] flex items-center gap-1"
        >
          <BookOpen className="w-3.5 h-3.5" /> Esercizi
        </button>
      </header>

      {/* e1RM Strength Chart */}
      <section className="card-surface p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-bold">Andamento Forza (e1RM)</h2>
          {loggedExercises.length > 0 && (
            <select
              value={activeExChartId}
              onChange={(e) => setSelectedExerciseId(e.target.value)}
              className="max-w-[175px] px-2.5 py-1 rounded-xl bg-[var(--bg-subtle)] text-xs font-semibold outline-none truncate"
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
          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={e1rmSeries}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.18} />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} domain={["auto", "auto"]} />
                <Tooltip />
                <Line
                  type="monotone"
                  dataKey="e1rm"
                  name="e1RM (kg)"
                  stroke="#007AFF"
                  strokeWidth={3}
                  dot={{ r: 4 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <div className="card-elevated p-4 text-xs text-[var(--text-secondary)] space-y-2">
            <p>
              Completa la tua prima sessione nella tab <strong>Palestra</strong>{" "}
              per vedere qui i grafici di progressione `e1RM`.
            </p>
            <div className="pt-1 border-t border-[var(--border-subtle)]">
              <div className="font-semibold text-[var(--text-primary)] mb-1">
                1RM di Riferimento (dal tuo Excel PT):
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {state.athlete.referenceLifts
                  .filter((r) => r.e1rm)
                  .map((r) => (
                    <div
                      key={r.pattern}
                      className="bg-[var(--bg-card)] px-2.5 py-1.5 rounded-lg border border-[var(--border-subtle)]"
                    >
                      <div className="text-[10px] text-[var(--text-tertiary)]">
                        {r.pattern}
                      </div>
                      <div className="text-xs font-bold tabular-nums">
                        {r.e1rm} kg
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Weekly Volume Bar Chart */}
      <section className="card-surface p-4 space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold">
            Volume Muscolare · {activeMc?.shortLabel}
          </h2>
          <span className="text-xs text-[var(--text-secondary)]">
            Serie / settimana
          </span>
        </div>
        {mounted && volumeData.length > 0 && (
          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={volumeData}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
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
        <section className="card-surface p-4 space-y-2.5">
          <h2 className="text-base font-bold">
            Ultime Sessioni ({state.workoutLogs.length})
          </h2>
          <div className="space-y-2">
            {state.workoutLogs.slice(0, 6).map((w) => (
              <div
                key={w.id}
                className="card-elevated px-3 py-2.5 flex items-center justify-between gap-2"
              >
                <div>
                  <div className="text-xs font-bold">
                    {w.microcycleLabel} · {w.sessionTitle}
                  </div>
                  <div className="text-[11px] text-[var(--text-tertiary)]">
                    {new Date(w.completedAt).toLocaleDateString("it-IT", {
                      day: "numeric",
                      month: "short",
                    })}{" "}
                    · {w.durationMinutes} min · {w.completedSets} serie
                  </div>
                </div>
                <div className="text-xs font-bold tabular-nums text-[#34C759]">
                  {w.totalTonnage} kg
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Optional Weight Card (No nagging) */}
      <section className="card-surface p-4 space-y-2.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Scale className="w-4 h-4 text-[#FF9F0A]" />
            <div>
              <h2 className="text-sm font-bold">Peso Corporeo (Facoltativo)</h2>
              <p className="text-[11px] text-[var(--text-secondary)]">
                Attuale: <strong>{state.athlete.weightKg} kg</strong> · Nessun
                promemoria invadente
              </p>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <input
            type="number"
            step="0.1"
            value={weightInput}
            onChange={(e) => setWeightInput(e.target.value)}
            className="w-24 px-3 py-2 rounded-xl bg-[var(--bg-subtle)] text-sm font-bold tabular-nums text-center outline-none"
          />
          <button
            type="button"
            onClick={() => {
              addWeighIn(Number(weightInput));
              setWeightSavedMsg(true);
              setTimeout(() => setWeightSavedMsg(false), 2000);
            }}
            className="px-4 py-2 rounded-xl bg-[#007AFF] text-white text-xs font-semibold"
          >
            {weightSavedMsg ? "Aggiornato ✓" : "Aggiorna peso"}
          </button>
        </div>
      </section>

      {/* Preferences: Theme, Household, Macros */}
      <section className="card-surface p-4 space-y-3.5">
        <h2 className="text-base font-bold">Preferenze App</h2>

        {/* Theme */}
        <div>
          <div className="text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
            Aspetto grafico
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {(
              [
                { key: "light", label: "Chiaro Fitness" },
                { key: "dark", label: "Scuro OLED" },
                { key: "system", label: "Sistema" },
              ] as Array<{ key: ThemeMode; label: string }>
            ).map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => setTheme(t.key)}
                className={`py-2 rounded-xl text-xs font-bold ${
                  state.theme === t.key
                    ? "bg-[#007AFF] text-white"
                    : "bg-[var(--bg-subtle)] text-[var(--text-secondary)]"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {/* Household size */}
        <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--border-subtle)]">
          <div>
            <div className="text-xs font-bold">Persone a tavola (Chef)</div>
            <div className="text-[11px] text-[var(--text-secondary)]">
              Scala automaticamente ingredienti e lista spesa
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() =>
                updateHouseholdSize((state.athlete.householdSize || 5) - 1)
              }
              className="w-8 h-8 rounded-full bg-[var(--bg-subtle)] font-bold"
            >
              -
            </button>
            <span className="w-6 text-center text-sm font-bold tabular-nums">
              {state.athlete.householdSize}
            </span>
            <button
              type="button"
              onClick={() =>
                updateHouseholdSize((state.athlete.householdSize || 5) + 1)
              }
              className="w-8 h-8 rounded-full bg-[var(--bg-subtle)] font-bold"
            >
              +
            </button>
          </div>
        </div>

        {/* Editable Macro Targets */}
        <div className="pt-2 border-t border-[var(--border-subtle)] space-y-2">
          <div className="text-xs font-bold">Target Macro (Feriale / Weekend)</div>
          {(["weekday", "weekend"] as const).map((pid) => {
            const prof = state.macroProfiles[pid];
            return (
              <div key={pid} className="card-elevated p-2.5 space-y-1.5">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span>{prof.label}</span>
                  <span className="text-[#FA114F] tabular-nums">
                    {prof.kcal} kcal
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { k: "protein", lbl: "Pro" },
                      { k: "carbs", lbl: "Carbo" },
                      { k: "fat", lbl: "Grassi" },
                    ] as const
                  ).map(({ k, lbl }) => (
                    <label
                      key={k}
                      className="text-[10px] text-[var(--text-secondary)]"
                    >
                      {lbl} (g)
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
                        className="mt-0.5 w-full px-2 py-1 rounded-lg bg-[var(--bg-card)] border border-[var(--border-subtle)] text-xs font-bold text-center tabular-nums"
                      />
                    </label>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Cloud Sync (Supabase) + Backup + iPhone PWA Guide */}
      <section className="card-surface p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Cloud className="w-4 h-4 text-[#007AFF]" />
            <h2 className="text-base font-bold">Cloud Sync & iPhone</h2>
          </div>
          <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[var(--bg-subtle)] text-[var(--text-secondary)]">
            {syncStatus}
          </span>
        </div>

        {supabaseEnabled ? (
          userEmail ? (
            <div className="card-elevated p-3 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-xs font-bold truncate">{userEmail}</div>
                <div className="text-[11px] text-[#34C759]">
                  Sincronizzazione Cloud attiva
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={forceSyncNow}
                  className="p-2 rounded-xl bg-[var(--bg-card)] border border-[var(--border-subtle)]"
                  title="Sincronizza ora"
                >
                  <RefreshCw className="w-4 h-4 text-[#007AFF]" />
                </button>
                <button
                  type="button"
                  onClick={signOut}
                  className="p-2 rounded-xl bg-[var(--bg-card)] border border-[var(--border-subtle)] text-[#FA114F]"
                  title="Esci"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              <input
                type="email"
                placeholder="Email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-subtle)] text-xs outline-none"
              />
              <input
                type="password"
                placeholder="Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-subtle)] text-xs outline-none"
              />
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={authLoading}
                  onClick={() => handleAuth("login")}
                  className="py-2 rounded-xl bg-[#007AFF] text-white text-xs font-bold"
                >
                  Accedi
                </button>
                <button
                  type="button"
                  disabled={authLoading}
                  onClick={() => handleAuth("signup")}
                  className="py-2 rounded-xl bg-[var(--bg-subtle)] text-xs font-bold"
                >
                  Registrati
                </button>
              </div>
              {authMsg && (
                <p className="text-xs text-[#007AFF] font-medium">{authMsg}</p>
              )}
            </div>
          )
        ) : (
          <p className="text-xs text-[var(--text-secondary)] bg-[var(--bg-elevated)] p-3 rounded-xl leading-relaxed">
            L&apos;app sta salvando in locale sul dispositivo. Per attivare il
            sync tra iPhone e PC, segui i 3 passaggi in{" "}
            <code>DEPLOY_IPHONE.md</code> (Supabase + Vercel gratis).
          </p>
        )}

        {/* JSON Backup */}
        <div className="flex items-center gap-2 pt-1">
          <button
            type="button"
            onClick={handleDownloadBackup}
            className="flex-1 py-2.5 rounded-xl bg-[var(--bg-subtle)] text-xs font-semibold flex items-center justify-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" /> Esporta Backup
          </button>
          <label className="flex-1 py-2.5 rounded-xl bg-[var(--bg-subtle)] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer">
            <Upload className="w-3.5 h-3.5" /> Importa Backup
            <input
              type="file"
              accept="application/json"
              onChange={handleImportFile}
              className="hidden"
            />
          </label>
        </div>
        {backupMsg && (
          <p className="text-xs font-semibold text-[#34C759]">{backupMsg}</p>
        )}

        {/* iPhone PWA Install Mini-Card */}
        <div className="card-elevated p-3 space-y-1">
          <div className="flex items-center gap-1.5 text-xs font-bold">
            <Smartphone className="w-4 h-4 text-[#5E5CE6]" />
            Installa come App su iPhone
          </div>
          <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed">
            Apri l&apos;URL Vercel in <strong>Safari</strong> su iPhone → tocca{" "}
            <strong>Condividi</strong> (quadrato con freccia) →{" "}
            <strong>Aggiungi alla schermata Home</strong>.
          </p>
        </div>
      </section>

      <ExerciseLibraryModal
        open={showLibrary}
        onClose={() => setShowLibrary(false)}
      />
    </div>
  );
}
