"use client";

import React, { useState } from "react";
import { GHISA_MOTION } from "@/lib/tokens";
import { formatItalianNumber } from "@/lib/format";

export type GhisaBarDatum = {
  key: string;
  label: string;
  value: number;
  unit?: string;
  sublabel?: string;
  highlight?: boolean;
};

/**
 * Flat high-contrast Ghisa sequential bar chart.
 * - Bars grow sequentially via GPU transform: scaleY (respects prefers-reduced-motion).
 * - Tapping any bar highlights its exact readout without clipping tooltips on narrow phones.
 * - Zero gradients, >=14px legible labels, Italian decimal formatting.
 */
export function GhisaSequentialBarChart({
  data,
  unitLabel = "",
  decimals = 1,
  useGrouping = false,
  emptyTitle,
  emptyDescription,
  ariaLabel,
}: {
  data: GhisaBarDatum[];
  unitLabel?: string;
  decimals?: number;
  useGrouping?: boolean;
  emptyTitle: string;
  emptyDescription: string;
  ariaLabel: string;
}) {
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);

  if (data.length === 0) {
    return (
      <div className="p-4 rounded-[20px] bg-[var(--ghisa-bg)] border border-[var(--ghisa-border)] space-y-1">
        <div className="text-[15px] font-bold text-[var(--ghisa-text)]">
          {emptyTitle}
        </div>
        <p className="text-[14px] text-[var(--ghisa-text-muted)] leading-snug">
          {emptyDescription}
        </p>
      </div>
    );
  }

  // Show up to the latest 8 bars so touch targets stay roomy on 360-430px screens
  const visible = data.slice(-8);
  const maxVal = Math.max(...visible.map((d) => d.value), 1);
  const minVal = Math.min(...visible.map((d) => d.value));
  const bestIdx = visible.reduce(
    (best, item, idx) => (item.value >= visible[best].value ? idx : best),
    0
  );

  const activeIdx =
    selectedIdx !== null && selectedIdx < visible.length
      ? selectedIdx
      : visible.length - 1;
  const activeItem = visible[activeIdx];

  return (
    <div className="space-y-3" role="region" aria-label={ariaLabel}>
      {/* Active / tapped datum readout */}
      <div className="flex items-baseline justify-between gap-2 px-3.5 py-2.5 rounded-[16px] bg-[var(--ghisa-bg)] border border-[var(--ghisa-border)]">
        <div className="text-[14px] text-[var(--ghisa-text-muted)] truncate">
          {activeItem.sublabel || activeItem.label}
        </div>
        <div className="font-display text-[28px] leading-none text-[var(--ghisa-accent)] shrink-0">
          {formatItalianNumber(activeItem.value, decimals, useGrouping)}
          {unitLabel ? ` ${unitLabel}` : ""}
        </div>
      </div>

      {/* Sequential animated vertical bars */}
      <div
        className="h-[156px] grid items-end gap-2 pt-4 px-1"
        style={{
          gridTemplateColumns: `repeat(${visible.length}, minmax(0, 1fr))`,
        }}
      >
        {visible.map((item, idx) => {
          // Keep visual contrast when values are tightly clustered (e.g. body weight 79..81 kg)
          const spread = maxVal - minVal;
          const ratio =
            spread > 0 && minVal > maxVal * 0.65
              ? 0.28 + ((item.value - minVal) / spread) * 0.72
              : item.value / maxVal;
          const heightPct = Math.max(14, Math.round(ratio * 100));
          const isSelected = idx === activeIdx;
          const isPeak = idx === bestIdx || item.highlight;

          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setSelectedIdx(idx)}
              aria-label={`${item.label}: ${formatItalianNumber(
                item.value,
                decimals,
                useGrouping
              )} ${unitLabel}`}
              aria-pressed={isSelected}
              className="h-full flex flex-col items-center justify-end gap-1.5 group focus-visible:outline-none"
            >
              <div className="w-full flex-1 flex items-end">
                <div
                  className={`w-full rounded-t-[10px] rounded-b-[4px] animate-chart-bar ${
                    isSelected
                      ? "bg-[var(--ghisa-accent)]"
                      : isPeak
                      ? "bg-[var(--ghisa-wave-fill)] border-2 border-[var(--ghisa-accent)]"
                      : "bg-[var(--ghisa-border-strong)]"
                  }`}
                  style={{
                    height: `${heightPct}%`,
                    animationDelay: `${idx * GHISA_MOTION.chartBarStaggerMs}ms`,
                  }}
                />
              </div>
              <span
                className={`text-[14px] leading-none tabular-nums truncate max-w-full ${
                  isSelected
                    ? "font-bold text-[var(--ghisa-text)]"
                    : "text-[var(--ghisa-text-muted)]"
                }`}
              >
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
