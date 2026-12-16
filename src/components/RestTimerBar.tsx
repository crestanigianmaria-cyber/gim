"use client";

import React, { useEffect, useRef, useState } from "react";
import { Pause, Play, Plus, RotateCcw, SkipForward, Timer } from "lucide-react";

function playBeep() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    gain.gain.setValueAtTime(0.16, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.45);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.45);
  } catch {
    // ignore audio restrictions
  }
  try {
    navigator.vibrate?.([120, 80, 120]);
  } catch {
    // ignore
  }
}

export function RestTimerBar({
  secondsLeft,
  totalSeconds,
  isRunning,
  label,
  onAddSeconds,
  onTogglePause,
  onStop,
  onStartPreset,
}: {
  secondsLeft: number;
  totalSeconds: number;
  isRunning: boolean;
  label?: string;
  onAddSeconds: (delta: number) => void;
  onTogglePause: () => void;
  onStop: () => void;
  onStartPreset: (sec: number) => void;
}) {
  const [finishedFlash, setFinishedFlash] = useState(false);
  const prevRef = useRef(secondsLeft);

  useEffect(() => {
    if (prevRef.current > 0 && secondsLeft === 0) {
      playBeep();
      setFinishedFlash(true);
      const t = setTimeout(() => setFinishedFlash(false), 3200);
      return () => clearTimeout(t);
    }
    prevRef.current = secondsLeft;
  }, [secondsLeft]);

  const mins = Math.floor(secondsLeft / 60);
  const secs = String(secondsLeft % 60).padStart(2, "0");
  const progress =
    totalSeconds > 0 ? Math.max(0, Math.min(1, secondsLeft / totalSeconds)) : 0;

  if (secondsLeft === 0 && !isRunning && !finishedFlash) {
    return (
      <div className="card-surface px-3.5 py-2.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-medium text-[var(--text-secondary)]">
          <Timer className="w-4 h-4 text-[#007AFF]" />
          <span>Recupero rapido</span>
        </div>
        <div className="flex items-center gap-1.5">
          {[90, 120, 180].map((sec) => (
            <button
              key={sec}
              type="button"
              onClick={() => onStartPreset(sec)}
              className="px-2.5 py-1 rounded-full text-xs font-semibold bg-[var(--bg-subtle)] text-[var(--text-primary)] active:scale-95 transition"
            >
              {sec === 90 ? "1:30" : sec === 120 ? "2:00" : "3:00"}
            </button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div
      className={`rounded-2xl px-3.5 py-2.5 shadow-lg border transition-colors ${
        finishedFlash
          ? "bg-[#34C759] text-white border-[#34C759]"
          : "bg-[#1C1C1E] text-white border-white/10"
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="text-[11px] uppercase tracking-wider opacity-75 truncate">
            {finishedFlash ? "Recupero completato — Tocca a te!" : label || "Timer Recupero"}
          </div>
          <div className="text-2xl font-bold tabular-nums leading-tight">
            {mins}:{secs}
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => onAddSeconds(-30)}
            className="px-2.5 py-1.5 rounded-xl bg-white/15 text-xs font-semibold active:scale-95"
          >
            -30s
          </button>
          <button
            type="button"
            onClick={() => onAddSeconds(30)}
            className="px-2.5 py-1.5 rounded-xl bg-white/15 text-xs font-semibold flex items-center gap-0.5 active:scale-95"
          >
            <Plus className="w-3 h-3" />
            30s
          </button>
          <button
            type="button"
            onClick={onTogglePause}
            aria-label={isRunning ? "Pausa" : "Riprendi"}
            className="p-2 rounded-xl bg-white/15 active:scale-95"
          >
            {isRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={onStop}
            aria-label="Salta recupero"
            className="p-2 rounded-xl bg-white/15 active:scale-95"
          >
            {finishedFlash ? (
              <RotateCcw className="w-4 h-4" />
            ) : (
              <SkipForward className="w-4 h-4" />
            )}
          </button>
        </div>
      </div>

      {!finishedFlash && (
        <div className="mt-2 h-1 w-full rounded-full bg-white/15 overflow-hidden">
          <div
            className="h-full bg-[#34C759] transition-all duration-300"
            style={{ width: `${progress * 100}%` }}
          />
        </div>
      )}
    </div>
  );
}
