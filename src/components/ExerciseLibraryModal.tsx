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
  title = "Parco Esercizi",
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
    const created = addCustomExercise({
      name: newName.trim(),
      muscleGroup: newMuscle,
      notes: newNotes.trim() || undefined,
      videoUrl: newVideo.trim() || undefined,
    });
    setNewName("");
    setNewNotes("");
    setNewVideo("");
    setShowCreate(false);
    if (onSelect) {
      onSelect(created);
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center">
      <div className="w-full max-w-2xl bg-[var(--bg-canvas)] rounded-t-3xl sm:rounded-3xl max-h-[90vh] flex flex-col overflow-hidden border border-[var(--border-subtle)] shadow-2xl">
        {/* Header */}
        <div className="px-4 py-3.5 bg-[var(--bg-card)] border-b border-[var(--border-subtle)] flex items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold">{title}</h2>
            <p className="text-xs text-[var(--text-secondary)]">
              {filtered.length} su {state.exercises.length} esercizi disponibili
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowCreate((v) => !v)}
              className="px-3 py-1.5 rounded-full bg-[#007AFF]/12 text-[#007AFF] text-xs font-semibold flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" />
              Nuovo
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Chiudi libreria"
              className="w-8 h-8 rounded-full bg-[var(--bg-subtle)] flex items-center justify-center"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Create custom exercise */}
        {showCreate && (
          <form
            onSubmit={handleCreate}
            className="p-4 bg-[var(--bg-card)] border-b border-[var(--border-subtle)] space-y-2.5"
          >
            <div className="text-xs font-bold uppercase tracking-wider text-[#5E5CE6]">
              Nuovo esercizio personalizzato
            </div>
            <input
              type="text"
              placeholder="Nome esercizio (es. Chest Press Inclinata)"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[var(--bg-subtle)] text-sm outline-none"
              required
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={newMuscle}
                onChange={(e) => setNewMuscle(e.target.value)}
                className="px-3 py-2 rounded-xl bg-[var(--bg-subtle)] text-sm outline-none"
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
                placeholder="Link video (opzionale)"
                value={newVideo}
                onChange={(e) => setNewVideo(e.target.value)}
                className="px-3 py-2 rounded-xl bg-[var(--bg-subtle)] text-sm outline-none"
              />
            </div>
            <textarea
              placeholder="Note esecuzione (opzionale)"
              value={newNotes}
              onChange={(e) => setNewNotes(e.target.value)}
              rows={2}
              className="w-full px-3 py-2 rounded-xl bg-[var(--bg-subtle)] text-sm outline-none resize-none"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="px-3 py-1.5 rounded-xl text-xs font-semibold text-[var(--text-secondary)]"
              >
                Annulla
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 rounded-xl bg-[#007AFF] text-white text-xs font-semibold"
              >
                Salva esercizio
              </button>
            </div>
          </form>
        )}

        {/* Search & Filter */}
        <div className="p-3 bg-[var(--bg-card)] border-b border-[var(--border-subtle)] space-y-2.5">
          <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-[var(--bg-subtle)]">
            <Search className="w-4 h-4 text-[var(--text-tertiary)] shrink-0" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cerca esercizio o muscolo..."
              className="w-full bg-transparent text-sm outline-none"
            />
            {query && (
              <button type="button" onClick={() => setQuery("")}>
                <X className="w-4 h-4 text-[var(--text-tertiary)]" />
              </button>
            )}
          </div>

          <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {muscles.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMuscle(m)}
                className={`px-3 py-1 rounded-full text-xs font-semibold whitespace-nowrap transition ${
                  muscle === m
                    ? "bg-[#007AFF] text-white"
                    : "bg-[var(--bg-subtle)] text-[var(--text-secondary)]"
                }`}
              >
                {m}
              </button>
            ))}
          </div>
        </div>

        {/* List */}
        <div className="flex-1 overflow-y-auto p-3 space-y-2">
          {filtered.map((ex) => {
            const expanded = expandedId === ex.id;
            return (
              <div key={ex.id} className="card-surface p-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 flex-wrap mb-0.5">
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[#5E5CE6]/12 text-[#5E5CE6]">
                        {ex.muscleGroup}
                      </span>
                      {ex.rmCategory && (
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-[var(--bg-subtle)] text-[var(--text-secondary)]">
                          {ex.rmCategory}
                        </span>
                      )}
                    </div>
                    <h3 className="text-sm font-bold leading-snug">{ex.name}</h3>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {ex.videoUrl && (
                      <a
                        href={ex.videoUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-2.5 py-1.5 rounded-xl bg-[#FA114F]/12 text-[#FA114F] text-xs font-semibold flex items-center gap-1"
                      >
                        Video <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                    {onSelect && (
                      <button
                        type="button"
                        onClick={() => {
                          onSelect(ex);
                          onClose();
                        }}
                        className="px-3 py-1.5 rounded-xl bg-[#007AFF] text-white text-xs font-semibold"
                      >
                        Scegli
                      </button>
                    )}
                  </div>
                </div>

                {ex.notes && (
                  <div className="mt-2">
                    <button
                      type="button"
                      onClick={() => setExpandedId(expanded ? null : ex.id)}
                      className="text-xs font-semibold text-[var(--text-secondary)] flex items-center gap-1"
                    >
                      {expanded ? (
                        <>
                          Nascondi note PT <ChevronUp className="w-3.5 h-3.5" />
                        </>
                      ) : (
                        <>
                          Note tecniche PT <ChevronDown className="w-3.5 h-3.5" />
                        </>
                      )}
                    </button>
                    {expanded && (
                      <p className="mt-1.5 text-xs text-[var(--text-secondary)] whitespace-pre-line leading-relaxed bg-[var(--bg-elevated)] p-2.5 rounded-xl">
                        {ex.notes}
                      </p>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
