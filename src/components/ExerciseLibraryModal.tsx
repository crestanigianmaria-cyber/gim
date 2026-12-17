"use client";

import React, { useMemo, useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Plus,
  Search,
  X,
} from "lucide-react";
import { useAppStore } from "@/lib/store";
import type { Exercise } from "@/types/app";

export function ExerciseLibraryModal({
  open,
  title = "Parco esercizi",
  onClose,
  onSelect,
}: {
  open: boolean;
  title?: string;
  onClose: () => void;
  onSelect?: (exercise: Exercise) => void;
}) {
  const { state, addCustomExercise } = useAppStore();
  const [query, setQuery] = useState("");
  const [muscle, setMuscle] = useState<string>("Tutti");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);

  const [newName, setNewName] = useState("");
  const [newMuscle, setNewMuscle] = useState("Petto");
  const [newRestSec, setNewRestSec] = useState("90");
  const [newStepKg, setNewStepKg] = useState("2,5");
  const [newNotes, setNewNotes] = useState("");
  const [newVideo, setNewVideo] = useState("");

  const muscles = useMemo(() => {
    const set = new Set(state.exercises.map((e) => e.muscleGroup));
    return ["Tutti", ...Array.from(set).sort((a, b) => a.localeCompare(b, "it"))];
  }, [state.exercises]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return state.exercises.filter((e) => {
      if (muscle !== "Tutti" && e.muscleGroup !== muscle) return false;
      if (!q) return true;
      return (
        e.name.toLowerCase().includes(q) ||
        e.muscleGroup.toLowerCase().includes(q) ||
        (e.rmCategory || "").toLowerCase().includes(q)
      );
    });
  }, [state.exercises, muscle, query]);

  if (!open) return null;

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const restVal = Math.max(15, Number(newRestSec) || 90);
    const stepVal = Math.max(0.5, Number(newStepKg.replace(",", ".")) || 2.5);
    const created = addCustomExercise({
      name: newName.trim(),
      muscleGroup: newMuscle,
      defaultRestSeconds: restVal,
      weightStepKg: stepVal,
      notes: newNotes.trim() || undefined,
      videoUrl: newVideo.trim() || undefined,
    });
    setNewName("");
    setNewNotes("");
    setNewVideo("");
    setNewRestSec("90");
    setNewStepKg("2,5");
    setShowCreate(false);
    if (onSelect) {
      onSelect(created);
      onClose();
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-50 bg-[#0B0C0A]/90 flex items-end sm:items-center justify-center"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[430px] bg-[var(--ghisa-bg)] rounded-t-[28px] sm:rounded-[28px] max-h-[90dvh] flex flex-col overflow-hidden border-t-2 sm:border-2 border-[var(--ghisa-border-strong)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drag handle */}
        <div className="pt-3 pb-1 bg-[var(--ghisa-surface)] flex justify-center sm:hidden" aria-hidden="true">
          <div className="w-11 h-1.5 rounded-full bg-[var(--ghisa-border-strong)]" />
        </div>

        {/* Header */}
        <div className="px-4 py-3 bg-[var(--ghisa-surface)] border-b border-[var(--ghisa-border)] flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h2 className="font-display text-[26px] uppercase leading-tight truncate">
              {title}
            </h2>
            <p className="text-[14px] text-[var(--ghisa-text-muted)] tabular-nums">
              {filtered.length} di {state.exercises.length} esercizi
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowCreate((v) => !v)}
              className="ghisa-pressable min-h-[48px] px-4 rounded-full bg-[var(--ghisa-accent)] text-[var(--ghisa-on-accent)] text-[14px] font-bold flex items-center gap-1"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              Nuovo
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Chiudi"
              className="ghisa-pressable w-12 h-12 rounded-full bg-[var(--ghisa-border)] text-[var(--ghisa-text)] flex items-center justify-center"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Create custom exercise */}
        {showCreate && (
          <form
            onSubmit={handleCreate}
            className="p-4 bg-[var(--ghisa-surface)] border-b border-[var(--ghisa-border)] space-y-3"
          >
            <input
              type="text"
              placeholder="Nome esercizio"
              aria-label="Nome esercizio"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              className="w-full min-h-[48px] px-4 rounded-[16px] bg-[var(--ghisa-bg)] border border-[var(--ghisa-border-strong)] text-[var(--ghisa-text)] outline-none"
              required
            />
            <div className="grid grid-cols-2 gap-2.5">
              <select
                aria-label="Gruppo muscolare"
                value={newMuscle}
                onChange={(e) => setNewMuscle(e.target.value)}
                className="min-h-[48px] px-3 rounded-[16px] bg-[var(--ghisa-bg)] border border-[var(--ghisa-border-strong)] text-[var(--ghisa-text)] outline-none"
              >
                {muscles
                  .filter((m) => m !== "Tutti")
                  .map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
              </select>
              <input
                type="url"
                placeholder="Video URL (opzionale)"
                aria-label="Video URL"
                value={newVideo}
                onChange={(e) => setNewVideo(e.target.value)}
                className="min-h-[48px] px-3 rounded-[16px] bg-[var(--ghisa-bg)] border border-[var(--ghisa-border-strong)] text-[var(--ghisa-text)] outline-none"
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <label className="space-y-1 text-[14px] text-[var(--ghisa-text-muted)]">
                <span>Pausa default (s)</span>
                <input
                  type="number"
                  inputMode="numeric"
                  min={15}
                  max={600}
                  value={newRestSec}
                  onChange={(e) => setNewRestSec(e.target.value)}
                  className="w-full min-h-[48px] px-3 rounded-[16px] bg-[var(--ghisa-bg)] border border-[var(--ghisa-border-strong)] text-[var(--ghisa-text)] outline-none tabular-nums"
                />
              </label>
              <label className="space-y-1 text-[14px] text-[var(--ghisa-text-muted)]">
                <span>Passo carico (kg)</span>
                <input
                  type="text"
                  inputMode="decimal"
                  value={newStepKg}
                  onChange={(e) => setNewStepKg(e.target.value)}
                  className="w-full min-h-[48px] px-3 rounded-[16px] bg-[var(--ghisa-bg)] border border-[var(--ghisa-border-strong)] text-[var(--ghisa-text)] outline-none tabular-nums"
                />
              </label>
            </div>
            <textarea
              placeholder="Note tecniche (opzionale)"
              aria-label="Note tecniche"
              value={newNotes}
              onChange={(e) => setNewNotes(e.target.value)}
              rows={2}
              className="w-full p-3.5 rounded-[16px] bg-[var(--ghisa-bg)] border border-[var(--ghisa-border-strong)] text-[var(--ghisa-text)] outline-none resize-none"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="ghisa-pressable min-h-[48px] px-4 rounded-[20px] bg-[var(--ghisa-border)] text-[14px] font-semibold text-[var(--ghisa-text)]"
              >
                Annulla
              </button>
              <button
                type="submit"
                className="ghisa-pressable min-h-[48px] px-5 rounded-[20px] bg-[var(--ghisa-accent)] text-[var(--ghisa-on-accent)] text-[15px] font-bold"
              >
                Salva esercizio
              </button>
            </div>
          </form>
        )}

        {/* Search & Filter */}
        <div className="px-4 py-3 bg-[var(--ghisa-surface)] border-b border-[var(--ghisa-border)] space-y-2.5">
          <div className="flex items-center gap-2.5 px-3.5 min-h-[48px] rounded-[16px] bg-[var(--ghisa-bg)] border border-[var(--ghisa-border-strong)]">
            <Search className="w-5 h-5 text-[var(--ghisa-text-muted)] shrink-0" aria-hidden="true" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cerca esercizio o muscolo..."
              aria-label="Cerca esercizio o muscolo"
              className="w-full bg-transparent text-[var(--ghisa-text)] outline-none"
            />
            {query && (
              <button
                type="button"
                aria-label="Pulisci ricerca"
                onClick={() => setQuery("")}
                className="w-10 h-10 flex items-center justify-center text-[var(--ghisa-text-muted)]"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            )}
          </div>

          <div className="flex gap-2 overflow-x-auto no-scrollbar pb-0.5">
            {muscles.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMuscle(m)}
                aria-pressed={muscle === m}
                className={`ghisa-pressable min-h-[40px] px-4 rounded-full text-[14px] font-semibold whitespace-nowrap ${
                  muscle === m
                    ? "bg-[var(--ghisa-accent)] text-[var(--ghisa-on-accent)]"
                    : "bg-[var(--ghisa-border)] text-[var(--ghisa-text-muted)]"
                }`}
              >
                {m}
              </button>
            ))}
          </div>
        </div>

        {/* List */}
        <div className="flex-1 overflow-y-auto p-4 pb-safe space-y-2.5">
          {filtered.length === 0 ? (
            <div className="ghisa-card p-6 text-center space-y-2">
              <p className="font-display text-[22px] uppercase">
                Nessun esercizio trovato
              </p>
              <p className="text-[14px] text-[var(--ghisa-text-muted)]">
                Prova a cambiare filtro oppure crea un nuovo esercizio con il pulsante in alto.
              </p>
            </div>
          ) : (
            filtered.map((ex) => {
              const expanded = expandedId === ex.id;
              return (
                <div key={ex.id} className="ghisa-card p-4 space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="text-[14px] font-semibold text-[var(--ghisa-text-muted)]">
                        {ex.muscleGroup}
                        {ex.rmCategory ? ` · ${ex.rmCategory}` : ""}
                      </div>
                      <h3 className="text-[16px] font-semibold leading-snug text-[var(--ghisa-text)] mt-0.5">
                        {ex.name}
                      </h3>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {ex.videoUrl && (
                        <a
                          href={ex.videoUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`Video esecuzione ${ex.name}`}
                          className="ghisa-pressable min-h-[48px] px-3.5 rounded-[16px] bg-[var(--ghisa-border)] text-[14px] font-semibold text-[var(--ghisa-text)] flex items-center gap-1"
                        >
                          Video <ExternalLink className="w-4 h-4" aria-hidden="true" />
                        </a>
                      )}
                      {onSelect && (
                        <button
                          type="button"
                          onClick={() => {
                            onSelect(ex);
                            onClose();
                          }}
                          className="ghisa-pressable min-h-[48px] px-4 rounded-[16px] bg-[var(--ghisa-accent)] text-[var(--ghisa-on-accent)] text-[14px] font-bold"
                        >
                          Scegli
                        </button>
                      )}
                    </div>
                  </div>

                  {ex.notes && (
                    <div>
                      <button
                        type="button"
                        onClick={() => setExpandedId(expanded ? null : ex.id)}
                        className="min-h-[40px] text-[14px] font-semibold text-[var(--ghisa-text-muted)] flex items-center gap-1"
                      >
                        Note tecniche
                        {expanded ? (
                          <ChevronUp className="w-4 h-4" aria-hidden="true" />
                        ) : (
                          <ChevronDown className="w-4 h-4" aria-hidden="true" />
                        )}
                      </button>
                      {expanded && (
                        <p className="mt-1.5 text-[14px] text-[var(--ghisa-text-muted)] whitespace-pre-line leading-relaxed pt-2 border-t border-[var(--ghisa-border)]">
                          {ex.notes}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
