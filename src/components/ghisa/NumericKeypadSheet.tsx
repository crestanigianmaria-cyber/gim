"use client";

import React, { useEffect, useState } from "react";
import { Delete, X } from "lucide-react";
import { formatItalianNumber } from "@/lib/format";

/**
 * Dedicated giant numeric keypad for sweaty-hand entry when tapping weight or reps.
 * Supports Italian decimal comma (",") for weight and avoids native OS keyboard layout jumps.
 */
export function NumericKeypadSheet({
  open,
  label,
  unit,
  initialValue,
  allowDecimal,
  onConfirm,
  onClose,
}: {
  open: boolean;
  label: string;
  unit?: string;
  initialValue: number;
  allowDecimal: boolean;
  onConfirm: (value: number) => void;
  onClose: () => void;
}) {
  const [buffer, setBuffer] = useState("");
  const [pristine, setPristine] = useState(true);

  useEffect(() => {
    if (!open) return;
    setBuffer(
      initialValue > 0
        ? formatItalianNumber(initialValue, allowDecimal ? 2 : 0, false)
        : "0"
    );
    setPristine(true);

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, initialValue, allowDecimal, onClose]);

  if (!open) return null;

  const pushChar = (ch: string) => {
    setBuffer((prev) => {
      if (ch === ",") {
        if (!allowDecimal) return prev;
        if (pristine) {
          setPristine(false);
          return "0,";
        }
        if (prev.includes(",")) return prev;
        return `${prev},`;
      }
      if (pristine || prev === "0") {
        setPristine(false);
        return ch;
      }
      if (prev.length >= 6) return prev;
      return `${prev}${ch}`;
    });
  };

  const handleBackspace = () => {
    setPristine(false);
    setBuffer((prev) => (prev.length <= 1 ? "0" : prev.slice(0, -1)));
  };

  const handleClear = () => {
    setPristine(false);
    setBuffer("0");
  };

  const handleSubmit = () => {
    const parsed = Number(buffer.replace(",", "."));
    if (Number.isFinite(parsed) && parsed >= 0) {
      onConfirm(allowDecimal ? parsed : Math.round(parsed));
    }
    onClose();
  };

  const keys = allowDecimal
    ? ["1", "2", "3", "4", "5", "6", "7", "8", "9", ",", "0", "back"]
    : ["1", "2", "3", "4", "5", "6", "7", "8", "9", "C", "0", "back"];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Inserisci ${label}`}
      className="fixed inset-0 z-50 bg-[#0B0C0A]/85 flex items-end justify-center"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-[var(--ghisa-surface)] border-t-2 border-[var(--ghisa-border-strong)] rounded-t-[32px] px-4 pt-4 pb-safe space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top bar */}
        <div className="flex items-center justify-between gap-3">
          <span className="text-[14px] font-semibold uppercase tracking-wider text-[var(--ghisa-text-muted)]">
            {label}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleClear}
              className="ghisa-pressable min-h-[48px] px-4 rounded-full bg-[var(--ghisa-border)] text-[14px] font-semibold text-[var(--ghisa-text-muted)]"
            >
              Azzera
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Chiudi tastierino"
              className="ghisa-pressable w-12 h-12 rounded-full bg-[var(--ghisa-border)] text-[var(--ghisa-text)] flex items-center justify-center"
            >
              <X className="w-6 h-6" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Display readout */}
        <div className="bg-[var(--ghisa-bg)] border border-[var(--ghisa-border)] rounded-[24px] px-5 py-4 flex items-baseline justify-end gap-2">
          <span className="font-display text-[68px] leading-none text-[var(--ghisa-text)]">
            {buffer}
          </span>
          {unit && (
            <span className="font-display text-[26px] uppercase text-[var(--ghisa-text-muted)]">
              {unit}
            </span>
          )}
        </div>

        {/* 3x4 giant key grid */}
        <div className="grid grid-cols-3 gap-2.5">
          {keys.map((k) => {
            if (k === "back") {
              return (
                <button
                  key={k}
                  type="button"
                  onClick={handleBackspace}
                  aria-label="Cancella cifra"
                  className="ghisa-pressable h-[62px] rounded-[20px] bg-[var(--ghisa-border)] text-[var(--ghisa-text)] flex items-center justify-center"
                >
                  <Delete className="w-7 h-7" aria-hidden="true" />
                </button>
              );
            }
            if (k === "C") {
              return (
                <button
                  key={k}
                  type="button"
                  onClick={handleClear}
                  aria-label="Azzera"
                  className="ghisa-pressable h-[62px] rounded-[20px] bg-[var(--ghisa-border)] font-display text-[28px] text-[var(--ghisa-text-muted)]"
                >
                  C
                </button>
              );
            }
            return (
              <button
                key={k}
                type="button"
                onClick={() => pushChar(k)}
                className="ghisa-pressable h-[62px] rounded-[20px] bg-[var(--ghisa-bg)] border border-[var(--ghisa-border-strong)] font-display text-[36px] text-[var(--ghisa-text)]"
              >
                {k}
              </button>
            );
          })}
        </div>

        {/* Confirm CTA */}
        <button
          type="button"
          onClick={handleSubmit}
          className="ghisa-pressable w-full h-[64px] rounded-[28px] bg-[var(--ghisa-accent)] text-[var(--ghisa-on-accent)] font-display text-[28px] uppercase tracking-wider"
        >
          Conferma
        </button>
      </div>
    </div>
  );
}
