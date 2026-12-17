"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { GHISA_MOTION } from "@/lib/tokens";
import { vibrateShort } from "@/lib/feedback";

export type GhisaButtonVariant = "primary" | "secondary" | "ghost" | "danger";
export type GhisaButtonSize = "md" | "lg" | "rest" | "hero";

const VARIANT_CLASSES: Record<GhisaButtonVariant, string> = {
  primary:
    "bg-[var(--ghisa-accent)] text-[var(--ghisa-on-accent)] border border-[var(--ghisa-accent)]",
  secondary:
    "bg-[var(--ghisa-surface)] text-[var(--ghisa-text)] border-2 border-[var(--ghisa-border-strong)] active:bg-[var(--ghisa-surface-pressed)]",
  ghost:
    "bg-transparent text-[var(--ghisa-text)] border border-[var(--ghisa-border)] active:bg-[var(--ghisa-surface)]",
  danger:
    "bg-[var(--ghisa-surface)] text-[var(--ghisa-danger)] border-2 border-[var(--ghisa-danger)] active:bg-[#2A1414]",
};

const SIZE_CLASSES: Record<GhisaButtonSize, string> = {
  md: "min-h-[48px] px-4 rounded-[24px] text-[16px] font-semibold",
  lg: "min-h-[60px] px-5 rounded-[24px] text-[18px] font-semibold",
  rest: "h-[76px] px-5 rounded-[28px] font-display text-[28px] uppercase tracking-wide",
  hero: "h-[112px] px-6 rounded-[32px] font-display text-[38px] uppercase tracking-wider",
};

export function GhisaButton({
  variant = "primary",
  size = "md",
  fullWidth = false,
  className = "",
  children,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: GhisaButtonVariant;
  size?: GhisaButtonSize;
  fullWidth?: boolean;
}) {
  return (
    <button
      type={props.type || "button"}
      {...props}
      className={`ghisa-pressable inline-flex items-center justify-center gap-2 disabled:opacity-40 disabled:pointer-events-none ${
        VARIANT_CLASSES[variant]
      } ${SIZE_CLASSES[size]} ${fullWidth ? "w-full" : ""} ${className}`}
    >
      {children}
    </button>
  );
}

/**
 * 72x72px round stepper button with long-press auto-repeat (for sweaty hands during sets).
 * Never blocks taps and cleanly releases on pointerup/pointercancel/pointerleave.
 */
export function GhisaRoundStepperButton({
  onStep,
  ariaLabel,
  disabled = false,
  children,
}: {
  onStep: () => void;
  ariaLabel: string;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  const onStepRef = useRef(onStep);
  onStepRef.current = onStep;

  const holdTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const repeatIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const didLongPressRef = useRef(false);
  const [pressing, setPressing] = useState(false);

  const clearTimers = useCallback(() => {
    if (holdTimeoutRef.current) {
      clearTimeout(holdTimeoutRef.current);
      holdTimeoutRef.current = null;
    }
    if (repeatIntervalRef.current) {
      clearInterval(repeatIntervalRef.current);
      repeatIntervalRef.current = null;
    }
    setPressing(false);
  }, []);

  useEffect(() => clearTimers, [clearTimers]);

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (disabled) return;
    if (e.button !== 0 && e.pointerType === "mouse") return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    didLongPressRef.current = false;
    setPressing(true);

    holdTimeoutRef.current = setTimeout(() => {
      didLongPressRef.current = true;
      vibrateShort();
      onStepRef.current();
      repeatIntervalRef.current = setInterval(() => {
        onStepRef.current();
      }, GHISA_MOTION.longPressIntervalMs);
    }, GHISA_MOTION.longPressDelayMs);
  };

  const handlePointerEnd = () => {
    clearTimers();
  };

  const handleClick = () => {
    if (disabled) return;
    if (didLongPressRef.current) {
      didLongPressRef.current = false;
      return;
    }
    onStepRef.current();
  };

  return (
    <button
      type="button"
      disabled={disabled}
      aria-label={ariaLabel}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerEnd}
      onPointerCancel={handlePointerEnd}
      onPointerLeave={handlePointerEnd}
      onClick={handleClick}
      onContextMenu={(e) => e.preventDefault()}
      style={{
        width: 72,
        height: 72,
        transform: pressing ? "scale(0.95)" : undefined,
      }}
      className="ghisa-pressable shrink-0 rounded-full bg-[var(--ghisa-border)] border-2 border-[var(--ghisa-border-strong)] text-[var(--ghisa-text)] flex items-center justify-center active:bg-[var(--ghisa-accent)] active:text-[var(--ghisa-on-accent)] active:border-[var(--ghisa-accent)] disabled:opacity-35"
    >
      {children}
    </button>
  );
}

/**
 * Giant Barlow Condensed 800 tabular number with directional vertical slide when changing.
 * Dynamically adapts font-size only if the formatted string exceeds 3 characters so standard
 * numbers render at full 112px without overflowing narrow 360px phones.
 */
export function AnimatedHeroNumber({
  numericValue,
  displayText,
  unitSuffix,
  className = "",
}: {
  numericValue: number;
  displayText: string;
  unitSuffix?: string;
  className?: string;
}) {
  const prevRef = useRef<number>(numericValue);
  const [animState, setAnimState] = useState<{
    dir: "up" | "down" | "none";
    seq: number;
  }>({ dir: "none", seq: 0 });

  useEffect(() => {
    if (prevRef.current !== numericValue) {
      const dir = numericValue > prevRef.current ? "up" : "down";
      prevRef.current = numericValue;
      setAnimState((s) => ({ dir, seq: s.seq + 1 }));
    }
  }, [numericValue]);

  const len = displayText.length;
  // Exact 112px for 1..3 chars (e.g. "80", "8", "100"), graceful fit for 4+ chars ("82,5", "102,5")
  const sizeClass =
    len <= 3
      ? "text-[112px]"
      : len === 4
      ? "text-[92px] min-[390px]:text-[104px]"
      : "text-[76px] min-[390px]:text-[88px]";

  const animClass =
    animState.dir === "up"
      ? "animate-num-up"
      : animState.dir === "down"
      ? "animate-num-down"
      : "";

  return (
    <span
      className={`inline-flex items-baseline justify-center overflow-hidden leading-[0.86] ${className}`}
    >
      <span
        key={animState.seq}
        className={`font-display ${sizeClass} text-[var(--ghisa-text)] tracking-[-0.02em] ${animClass}`}
      >
        {displayText}
      </span>
      {unitSuffix && (
        <span className="font-display text-[24px] text-[var(--ghisa-text-muted)] ml-1 uppercase">
          {unitSuffix}
        </span>
      )}
    </span>
  );
}

/**
 * Clear Ghisa empty state block for screens/sections with no data yet.
 */
export function GhisaEmptyState({
  icon,
  title,
  description,
  actionLabel,
  onAction,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="ghisa-card p-6 text-center space-y-4">
      <div
        aria-hidden="true"
        className="w-14 h-14 mx-auto rounded-[20px] bg-[var(--ghisa-border)] text-[var(--ghisa-accent)] flex items-center justify-center"
      >
        {icon}
      </div>
      <div className="space-y-1.5">
        <h3 className="font-display text-[26px] uppercase leading-tight text-[var(--ghisa-text)]">
          {title}
        </h3>
        <p className="text-[15px] text-[var(--ghisa-text-muted)] leading-snug max-w-[300px] mx-auto">
          {description}
        </p>
      </div>
      {actionLabel && onAction && (
        <GhisaButton variant="primary" size="md" fullWidth onClick={onAction}>
          {actionLabel}
        </GhisaButton>
      )}
    </div>
  );
}
