"use client";

import React from "react";

type RingSpec = {
  label: string;
  current: number;
  target: number;
  color: string;
  trackColor: string;
  unit: string;
};

export function MacroRings({
  kcal,
  kcalTarget,
  protein,
  proteinTarget,
  carbs,
  carbsTarget,
  fat,
  fatTarget,
  size = 148,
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
  const rings: Array<RingSpec & { radius: number; stroke: number }> = [
    {
      label: "Calorie",
      current: kcal,
      target: kcalTarget,
      color: "var(--ring-kcal)",
      trackColor: "rgba(250, 17, 79, 0.14)",
      unit: "kcal",
      radius: 60,
      stroke: 11,
    },
    {
      label: "Proteine",
      current: protein,
      target: proteinTarget,
      color: "var(--ring-protein)",
      trackColor: "rgba(52, 199, 89, 0.16)",
      unit: "g",
      radius: 45,
      stroke: 11,
    },
    {
      label: "Carbo",
      current: carbs,
      target: carbsTarget,
      color: "var(--ring-carbs)",
      trackColor: "rgba(0, 122, 255, 0.16)",
      unit: "g",
      radius: 30,
      stroke: 11,
    },
  ];

  const center = 75;
  const fatPct = fatTarget > 0 ? Math.min(1.4, fat / fatTarget) : 0;

  return (
    <div className="flex items-center gap-4">
      <div
        className="relative shrink-0"
        style={{ width: size, height: size }}
        aria-label="Anelli Macro"
      >
        <svg viewBox="0 0 150 150" className="w-full h-full -rotate-90">
          {rings.map((r) => {
            const circ = 2 * Math.PI * r.radius;
            const ratio = r.target > 0 ? Math.min(1.0, r.current / r.target) : 0;
            const offset = circ * (1 - ratio);
            return (
              <g key={r.label}>
                <circle
                  cx={center}
                  cy={center}
                  r={r.radius}
                  fill="none"
                  stroke={r.trackColor}
                  strokeWidth={r.stroke}
                />
                <circle
                  cx={center}
                  cy={center}
                  r={r.radius}
                  fill="none"
                  stroke={r.color}
                  strokeWidth={r.stroke}
                  strokeLinecap="round"
                  strokeDasharray={circ}
                  strokeDashoffset={offset}
                  style={{ transition: "stroke-dashoffset 450ms cubic-bezier(0.22,1,0.36,1)" }}
                />
              </g>
            );
          })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
          <span className="text-[11px] font-medium text-[var(--text-secondary)]">
            {kcalTarget > 0 ? `${Math.round((kcal / kcalTarget) * 100)}%` : "0%"}
          </span>
        </div>
      </div>

      <div className="flex-1 min-w-0 space-y-2.5">
        <MacroStatRow
          label="Calorie"
          current={Math.round(kcal)}
          target={Math.round(kcalTarget)}
          unit="kcal"
          color="var(--ring-kcal)"
        />
        <MacroStatRow
          label="Proteine"
          current={Math.round(protein)}
          target={Math.round(proteinTarget)}
          unit="g"
          color="var(--ring-protein)"
        />
        <MacroStatRow
          label="Carbo"
          current={Math.round(carbs)}
          target={Math.round(carbsTarget)}
          unit="g"
          color="var(--ring-carbs)"
        />
        <MacroStatRow
          label="Grassi"
          current={Math.round(fat)}
          target={Math.round(fatTarget)}
          unit="g"
          color="var(--ring-fat)"
          barPct={fatPct * 100}
        />
      </div>
    </div>
  );
}

function MacroStatRow({
  label,
  current,
  target,
  unit,
  color,
  barPct,
}: {
  label: string;
  current: number;
  target: number;
  unit: string;
  color: string;
  barPct?: number;
}) {
  const surplus = current >= target && target > 0;
  return (
    <div className="flex items-center justify-between gap-2 text-xs">
      <div className="flex items-center gap-1.5 min-w-0">
        <span
          className="w-2.5 h-2.5 rounded-full shrink-0"
          style={{ backgroundColor: color }}
        />
        <span className="font-medium text-[var(--text-secondary)] truncate">
          {label}
        </span>
      </div>
      <div className="tabular-nums font-semibold text-right shrink-0">
        <span style={{ color: surplus ? color : "var(--text-primary)" }}>
          {current}
        </span>
        <span className="text-[var(--text-tertiary)] font-normal">
          {" "}
          / {target} {unit}
        </span>
      </div>
      {barPct !== undefined ? null : null}
    </div>
  );
}
