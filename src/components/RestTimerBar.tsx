"use client";

import React, { useEffect, useRef, useState } from "react";
import { Plus, Timer, X } from "lucide-react";

function playChime() {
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
    gain.gain.setValueAtTime(0.14, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.42);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.42);
  } catch {
    // ignore audio restrictions
  }
  try {
    navigator.vibrate?.([100, 70, 100]);
  } catch {
    // ignore
  }
}

export function RestTimerBar({
  endsAt,
  totalSeconds,
  onAdjustSeconds,
  onStop,
  onStartPreset,
}: {
  endsAt: number | null;
  totalSeconds: number;
  onAdjustSeconds: (delta: number) => void;
  onStop: () => void;
  onStartPreset: (sec: number) => void;
}) {
  const [now, setNow] = useState(() => Date.now());
  const [doneBanner, setDoneBanner] = useState(false);
  const firedEndsAtRef = useRef<number | null>(null);

  useEffect(() => {
    if (!endsAt) return;
    const tick = () => setNow(Date.now());
    tick();
    const id = setInterval(tick, 250);
    const onVis = () => {
      if (document.visibilityState === "visible") tick();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [endsAt]);

  const secondsLeft = endsAt
    ? Math.max(0, Math.ceil((endsAt - now) / 1000))
    : 0;

  useEffect(() => {
    if (endsAt && secondsLeft === 0 && firedEndsAtRef.current !== endsAt) {
      firedEndsAtRef.current = endsAt;
      playChime();
      setDoneBanner(true);
      onStop();
      const t = setTimeout(() => setDoneBanner(false), 3200);
      return () => clearTimeout(t);
    }
  }, [endsAt, secondsLeft, onStop]);

  if (doneBanner) {
    return (
      <div className="rounded-2xl px-4 py-3 bg-[#34C759] text-white flex items-center justify-between shadow-sm">
        <span className="text-sm font-semibold">
          Recupero finito · Pronto per la prossima serie
        </span>
        <button
          type="button"
          onClick={() => setDoneBanner(false)}
          aria-label="Chiudi avviso"
          className="p-1 rounded-full bg-white/20"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    );
  }

  if (!endsAt || secondsLeft <= 0) {
    return (
      <div className="flex items-center justify-between px-3.5 py-2 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)]">
        <div className="flex items-center gap-2 text-xs font-medium text-[var(--text-secondary)]">
          <Timer className="w-4 h-4 text-[var(--accent-primary)]" />
          <span>Timer</span>
        </div>
        <div className="flex items-center gap-1.5">
          {[90, 120, 180].map((sec) => (
            <button
              key={sec}
              type="button"
              onClick={() => onStartPreset(sec)}
              className="px-3 py-1 rounded-full text-xs font-semibold bg-[var(--bg-subtle)] text-[var(--text-primary)] active:scale-95 transition tabular-nums"
            >
              {sec === 90 ? "1:30" : sec === 120 ? "2:00" : "3:00"}
            </button>
          ))}
        </div>
      </div>
    );
  }

  const mins = Math.floor(secondsLeft / 60);
  const secs = String(secondsLeft % 60).padStart(2, "0");
  const progress =
    totalSeconds > 0 ? Math.max(0, Math.min(1, secondsLeft / totalSeconds)) : 0;

  return (
    <div className="rounded-2xl px-4 py-2.5 bg-[#161618] text-white border border-white/10 shadow-md">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-baseline gap-2.5">
          <span className="text-2xl font-bold tabular-nums tracking-tight">
            {mins}:{secs}
          </span>
          <span className="text-xs text-white/60 font-medium">Recupero</span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onAdjustSeconds(-30)}
            className="px-2.5 py-1.5 rounded-xl bg-white/12 text-xs font-semibold active:scale-95 tabular-nums"
          >
            -30s
          </button>
          <button
            type="button"
            onClick={() => onAdjustSeconds(30)}
            className="px-2.5 py-1.5 rounded-xl bg-white/12 text-xs font-semibold flex items-center gap-0.5 active:scale-95 tabular-nums"
          >
            <Plus className="w-3 h-3" />
            30s
          </button>
          <button
            type="button"
            onClick={onStop}
            className="px-3 py-1.5 rounded-xl bg-white/20 text-xs font-semibold active:scale-95"
          >
            Salta
          </button>
        </div>
      </div>

      <div className="mt-2 h-1 w-full rounded-full bg-white/15 overflow-hidden">
        <div
          className="h-full bg-[#34C759] transition-all duration-300"
          style={{ width: `${progress * 100}%` }}
        />
      </div>
    </div>
  );
}
