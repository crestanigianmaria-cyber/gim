"use client";

import React, { useEffect } from "react";
import { X } from "lucide-react";

export function BottomSheet({
  open,
  title,
  subtitle,
  onClose,
  headerAction,
  children,
}: {
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  headerAction?: React.ReactNode;
  children: React.ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0B0C0A]/85"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-[var(--ghisa-surface)] rounded-t-[28px] sm:rounded-[28px] max-h-[88vh] flex flex-col overflow-hidden border-t-2 sm:border-2 border-[var(--ghisa-border-strong)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drag handle */}
        <div className="pt-3 pb-1 flex justify-center sm:hidden" aria-hidden="true">
          <div className="w-11 h-1.5 rounded-full bg-[var(--ghisa-border-strong)]" />
        </div>

        {/* Header */}
        <div className="px-5 py-3.5 border-b border-[var(--ghisa-border)] flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h3 className="font-display text-[26px] uppercase leading-tight text-[var(--ghisa-text)] truncate">
              {title}
            </h3>
            {subtitle && (
              <p className="text-[14px] text-[var(--ghisa-text-muted)] truncate mt-0.5">
                {subtitle}
              </p>
            )}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {headerAction}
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

        {/* Content */}
        <div className="flex-1 overflow-y-auto px-5 py-4 pb-safe">
          {children}
        </div>
      </div>
    </div>
  );
}
