"use client";

import React from "react";

export function MacroRings({
  kcal,
  kcalTarget,
  protein,
  proteinTarget,
  carbs,
  carbsTarget,
  fat,
  fatTarget,
  size = 144,
}: {
  kcal: number;
  kcalTarget: number;
  protein: number;
  proteinTarget: number;
  carbs: number;
  carbsTarget: number;
  fat: number;
  fatTarget: number;
  size?: number;
}) {
  const rings = [
    {
      key: "kcal",
      current: kcal,
      target: kcalTarget,
      color: "var(--ring-kcal)",
      track: "rgba(250, 17, 79, 0.13)",
      radius: 60,
      stroke: 11.5,
    },
    {
      key: "pro",
      current: protein,
      target: proteinTarget,
      color: "var(--ring-protein)",
      track: "rgba(52, 199, 89, 0.14)",
      radius: 44.5,
      stroke: 11.5,
    },
    {
      key: "carb",
      current: carbs,
      target: carbsTarget,
      color: "var(--ring-carbs)",
      track: "rgba(0, 122, 255, 0.14)",
      radius: 29,
      stroke: 11.5,
    },
  ];

  const pct = kcalTarget > 0 ? Math.round((kcal / kcalTarget) * 100) : 0;

  return (
    <div className="flex items-center gap-5">
      <div
        className="relative shrink-0"
        style={{ width: size, height: size }}
        aria-label="Progresso macro"
      >
        <svg viewBox="0 0 150 150" className="w-full h-full -rotate-90">
          {rings.map((r) => {
            const circ = 2 * Math.PI * r.radius;
            const ratio = r.target > 0 ? Math.min(1, r.current / r.target) : 0;
            const offset = circ * (1 - ratio);
            return (
              <g key={r.key}>
                <circle
                  cx={75}
                  cy={75}
                  r={r.radius}
                  fill="none"
                  stroke={r.track}
                  strokeWidth={r.stroke}
                />
                <circle
                  cx={75}
                  cy={75}
                  r={r.radius}
                  fill="none"
                  stroke={r.color}
                  strokeWidth={r.stroke}
                  strokeLinecap="round"
                  strokeDasharray={circ}
                  strokeDashoffset={offset}
                  style={{
                    transition: "stroke-dashoffset 500ms cubic-bezier(0.22,1,0.36,1)",
                  }}
                />
              </g>
            );
          })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
          <span className="text-[13px] font-bold tabular-nums">{pct}%</span>
        </div>
      </div>

      <div className="flex-1 min-w-0 space-y-2.5">
        <MetricLine
          label="Calorie"
          value={Math.round(kcal)}
          target={Math.round(kcalTarget)}
          unit="kcal"
          color="var(--ring-kcal)"
        />
        <MetricLine
          label="Proteine"
          value={Math.round(protein)}
          target={Math.round(proteinTarget)}
          unit="g"
          color="var(--ring-protein)"
        />
        <MetricLine
          label="Carbo"
          value={Math.round(carbs)}
          target={Math.round(carbsTarget)}
          unit="g"
          color="var(--ring-carbs)"
        />
        <MetricLine
          label="Grassi"
          value={Math.round(fat)}
          target={Math.round(fatTarget)}
          unit="g"
          color="var(--ring-fat)"
        />
      </div>
    </div>
  );
}

function MetricLine({
  label,
  value,
  target,
  unit,
  color,
}: {
  label: string;
  value: number;
  target: number;
  unit: string;
  color: string;
}) {
  const reached = target > 0 && value >= target;
  return (
    <div className="flex items-baseline justify-between gap-2">
      <div className="flex items-center gap-2 min-w-0">
        <span
          className="w-2 h-2 rounded-full shrink-0"
          style={{ backgroundColor: color }}
        />
        <span className="text-[13px] text-[var(--text-secondary)] truncate">
          {label}
        </span>
      </div>
      <div className="tabular-nums text-[13px] shrink-0">
        <span
          className="font-bold"
          style={{ color: reached ? color : "var(--text-primary)" }}
        >
          {value}
        </span>
        <span className="text-[var(--text-tertiary)]">
          /{target}
          {unit === "kcal" ? "" : unit}
        </span>
      </div>
    </div>
  );
}
