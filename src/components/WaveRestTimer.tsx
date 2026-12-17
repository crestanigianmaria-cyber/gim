"use client";

import React, { useEffect, useRef, useState } from "react";
import { RotateCcw, Trophy, Volume2, VolumeX } from "lucide-react";
import { formatClockMMSS } from "@/lib/format";
import {
  playCountdownTickSound,
  playRestCompleteSound,
  vibrateRestComplete,
  vibrateShort,
  vibrateTick,
} from "@/lib/feedback";
import { GhisaButton } from "@/components/ghisa/Primitives";

/**
 * Schermata 2: Pausa con onda a tutto schermo (Stile "Ghisa").
 * - Wall-clock driven (endsAt - Date.now()): accurate across screen lock, background, and reload.
 * - Full-screen wave fill (#3D4F0C) with 4px lime border (#C8F532), starts at 90% height and drains smoothly at 60fps via GPU transform.
 * - Seamless ~4s horizontal wave loop (stops under prefers-reduced-motion).
 * - Giant 156px timer, "PAUSA", "Prossima: ...", and only two 76px buttons ("+30 s" and "Salta").
 * - Last 3 seconds: pulse + 1 haptic tick per second. At 0: long vibration + optional sound + auto-return.
 */
export function WaveRestTimer({
  endsAt,
  totalSeconds,
  nextLabel,
  soundEnabled,
  onToggleSound,
  onAdd30,
  onSkip,
  onComplete,
  undoSecondsLeft,
  onUndo,
  prBadgeText,
}: {
  endsAt: number;
  totalSeconds: number;
  nextLabel: string;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onAdd30: () => void;
  onSkip: () => void;
  onComplete: () => void;
  undoSecondsLeft?: number;
  onUndo?: () => void;
  prBadgeText?: string | null;
}) {
  const [secondsLeft, setSecondsLeft] = useState<number>(() =>
    Math.max(0, Math.ceil((endsAt - Date.now()) / 1000))
  );

  const waveLevelRef = useRef<HTMLDivElement | null>(null);
  const completedEndsAtRef = useRef<number | null>(null);
  const lastCountdownSecRef = useRef<number | null>(null);

  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;
  const soundEnabledRef = useRef(soundEnabled);
  soundEnabledRef.current = soundEnabled;

  // Wall-clock loop: smooth 60fps GPU wave drain + exact integer second state
  useEffect(() => {
    let rafId = 0;
    let alive = true;
    const totalMs = Math.max(1000, totalSeconds * 1000);

    const updateFrame = () => {
      if (!alive) return;
      const remainingMs = Math.max(0, endsAt - Date.now());
      const progress = Math.max(0, Math.min(1, remainingMs / totalMs));
      // Wave starts at 90% screen height and drains proportionally to remaining time
      const levelPct = progress * 90;
      const translateYPct = 100 - levelPct;

      if (waveLevelRef.current) {
        waveLevelRef.current.style.transform = `translate3d(0, ${translateYPct.toFixed(
          3
        )}%, 0)`;
      }

      const sec = Math.max(0, Math.ceil(remainingMs / 1000));
      setSecondsLeft((prev) => (prev === sec ? prev : sec));

      if (remainingMs <= 0) {
        if (completedEndsAtRef.current !== endsAt) {
          completedEndsAtRef.current = endsAt;
          vibrateRestComplete();
          playRestCompleteSound(soundEnabledRef.current);
          onCompleteRef.current();
        }
        return;
      }

      rafId = window.requestAnimationFrame(updateFrame);
    };

    // Immediate first frame + 250ms background fallback interval + visibility/focus resync
    updateFrame();
    const bgInterval = window.setInterval(() => {
      if (!alive) return;
      const remainingMs = Math.max(0, endsAt - Date.now());
      const sec = Math.max(0, Math.ceil(remainingMs / 1000));
      setSecondsLeft((prev) => (prev === sec ? prev : sec));
      if (remainingMs <= 0 && completedEndsAtRef.current !== endsAt) {
        completedEndsAtRef.current = endsAt;
        vibrateRestComplete();
        playRestCompleteSound(soundEnabledRef.current);
        onCompleteRef.current();
      }
    }, 250);

    const handleResume = () => {
      if (document.visibilityState === "visible") {
        window.cancelAnimationFrame(rafId);
        updateFrame();
      }
    };

    document.addEventListener("visibilitychange", handleResume);
    window.addEventListener("focus", handleResume);
    window.addEventListener("pageshow", handleResume);

    return () => {
      alive = false;
      window.cancelAnimationFrame(rafId);
      window.clearInterval(bgInterval);
      document.removeEventListener("visibilitychange", handleResume);
      window.removeEventListener("focus", handleResume);
      window.removeEventListener("pageshow", handleResume);
    };
  }, [endsAt, totalSeconds]);

  // Last 3 seconds (3, 2, 1): haptic tick + subtle pulse
  useEffect(() => {
    if (secondsLeft >= 1 && secondsLeft <= 3) {
      if (lastCountdownSecRef.current !== secondsLeft) {
        lastCountdownSecRef.current = secondsLeft;
        vibrateTick();
        playCountdownTickSound(soundEnabled);
      }
    } else if (secondsLeft > 3) {
      lastCountdownSecRef.current = null;
    }
  }, [secondsLeft, soundEnabled]);

  const isFinalCountdown = secondsLeft >= 1 && secondsLeft <= 3;
  const initialProgress = Math.max(
    0,
    Math.min(1, Math.max(0, endsAt - Date.now()) / Math.max(1000, totalSeconds * 1000))
  );
  const initialTranslateY = 100 - initialProgress * 90;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Timer pausa"
      data-testid="wave-rest-screen"
      className="fixed inset-0 z-40 bg-[var(--ghisa-bg)] text-[var(--ghisa-text)] overflow-hidden select-none"
    >
      {/* FULL-SCREEN GPU ANIMATED WAVE LAYER */}
      <div
        aria-hidden="true"
        className="animate-wave-rise absolute inset-0 pointer-events-none"
      >
        <div
          ref={waveLevelRef}
          data-testid="wave-level-layer"
          className="absolute inset-0 will-change-transform"
          style={{
            transform: `translate3d(0, ${initialTranslateY.toFixed(3)}%, 0)`,
          }}
        >
          {/* Seamless 200%-wide horizontal looping wave (~4s cycle) */}
          <div className="animate-wave-scroll absolute -top-[22px] left-0 w-[200%] h-[44px]">
            <svg
              viewBox="0 0 800 44"
              preserveAspectRatio="none"
              className="w-full h-full block"
            >
              {/* Two identical 400-unit sine cycles for seamless -50% horizontal loop */}
              <path
                d="M 0 22 Q 100 4, 200 22 T 400 22 Q 500 4, 600 22 T 800 22 L 800 44 L 0 44 Z"
                fill="#3D4F0C"
              />
              <path
                d="M 0 22 Q 100 4, 200 22 T 400 22 Q 500 4, 600 22 T 800 22"
                fill="none"
                stroke="#C8F532"
                strokeWidth="4"
                vectorEffect="non-scaling-stroke"
              />
            </svg>
          </div>

          {/* Solid flat olive body fill underneath the wave */}
          <div className="absolute top-[20px] left-0 right-0 bottom-[-120px] bg-[var(--ghisa-wave-fill)]" />
        </div>
      </div>

      {/* FOREGROUND INTERACTIVE LAYER */}
      <div className="relative z-10 h-full max-w-[430px] mx-auto px-4 pt-safe pb-safe flex flex-col justify-between">
        {/* Top bar: Optional 5s Undo pill + Sound toggle */}
        <div className="flex items-center justify-between gap-2 min-h-[52px]">
          <div>
            {undoSecondsLeft && undoSecondsLeft > 0 && onUndo ? (
              <button
                type="button"
                onClick={onUndo}
                className="ghisa-pressable min-h-[48px] px-4 rounded-full bg-[var(--ghisa-bg)] border-2 border-[var(--ghisa-accent)] text-[var(--ghisa-text)] text-[14px] font-bold flex items-center gap-2 tabular-nums"
              >
                <RotateCcw className="w-4 h-4 text-[var(--ghisa-accent)]" aria-hidden="true" />
                Annulla serie ({undoSecondsLeft}s)
              </button>
            ) : null}
          </div>

          <button
            type="button"
            onClick={onToggleSound}
            aria-label={
              soundEnabled
                ? "Disattiva suono a fine pausa"
                : "Attiva suono a fine pausa"
            }
            aria-pressed={soundEnabled}
            className="ghisa-pressable w-12 h-12 rounded-full bg-[var(--ghisa-bg)]/80 border border-[var(--ghisa-border-strong)] text-[var(--ghisa-text)] flex items-center justify-center"
          >
            {soundEnabled ? (
              <Volume2 className="w-5 h-5 text-[var(--ghisa-accent)]" aria-hidden="true" />
            ) : (
              <VolumeX className="w-5 h-5 text-[var(--ghisa-text-muted)]" aria-hidden="true" />
            )}
          </button>
        </div>

        {/* CENTER GIANT TIMER BLOCK */}
        <div className="flex flex-col items-center justify-center text-center space-y-3 my-auto">
          {prBadgeText && (
            <div
              role="status"
              aria-live="assertive"
              className="animate-pr-pop inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[var(--ghisa-accent)] text-[var(--ghisa-on-accent)]"
            >
              <Trophy className="w-5 h-5 shrink-0" aria-hidden="true" />
              <span className="font-display text-[20px] uppercase tracking-wide">
                Nuovo record · {prBadgeText}
              </span>
            </div>
          )}

          <span className="font-display text-[24px] uppercase tracking-[0.22em] text-[var(--ghisa-text)]">
            PAUSA
          </span>

          <div
            role="timer"
            aria-live="off"
            aria-label={`Pausa rimanente ${formatClockMMSS(secondsLeft)}`}
            data-testid="wave-timer-readout"
            key={isFinalCountdown ? `pulse-${secondsLeft}` : "steady"}
            className={`font-display leading-[0.86] tracking-[-0.02em] ${
              isFinalCountdown
                ? "animate-timer-pulse text-[var(--ghisa-accent)]"
                : "text-[var(--ghisa-text)]"
            }`}
            style={{ fontSize: "var(--size-timer)" }}
          >
            {formatClockMMSS(secondsLeft)}
          </div>

          <div className="px-5 py-2.5 rounded-full bg-[var(--ghisa-bg)]/85 border border-[var(--ghisa-border-strong)] max-w-full">
            <p className="text-[16px] font-semibold text-[var(--ghisa-text)] truncate tabular-nums">
              Prossima: {nextLabel}
            </p>
          </div>
        </div>

        {/* BOTTOM THUMB ZONE: ONLY TWO 76px BUTTONS ("+30 s" & "Salta") */}
        <div className="grid grid-cols-2 gap-3 pb-2">
          <GhisaButton
            variant="secondary"
            size="rest"
            onClick={() => {
              vibrateShort();
              onAdd30();
            }}
            aria-label="Aggiungi 30 secondi di pausa"
          >
            +30 s
          </GhisaButton>
          <GhisaButton
            variant="primary"
            size="rest"
            onClick={() => {
              vibrateShort();
              onSkip();
            }}
            aria-label="Salta pausa e torna alla serie"
          >
            Salta
          </GhisaButton>
        </div>
      </div>
    </div>
  );
}
