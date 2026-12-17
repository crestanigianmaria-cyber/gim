/**
 * Centralized Design Tokens — Stile "Ghisa"
 * Flat, dark, high-contrast, zero gradients. Single source of truth for UI & charts.
 */

export const GHISA_COLORS = {
  bg: "#0B0C0A",
  surface: "#1D1F1A",
  surfacePressed: "#262922",
  border: "#2A2C25",
  borderStrong: "#3A3D33",
  text: "#F4F5F0",
  textMuted: "#A6A99E",
  accent: "#C8F532",
  onAccent: "#101300",
  waveFill: "#3D4F0C",
  danger: "#FF5252",
  onDanger: "#120404",
} as const;

export const GHISA_TYPOGRAPHY = {
  displayFamily: "var(--font-display), 'Barlow Condensed', sans-serif",
  bodyFamily: "var(--font-body), 'Barlow', system-ui, sans-serif",
  sizes: {
    timerPx: 156,
    metricPx: 112,
    exerciseTitlePx: 52,
    sectionTitlePx: 32,
    cardTitlePx: 22,
    bodyPx: 16,
    minPx: 14,
  },
} as const;

export const GHISA_SPACE = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  section: 32,
} as const;

export const GHISA_RADII = {
  sm: 16,
  card: 24,
  panel: 28,
  cta: 32,
  pill: 9999,
} as const;

export const GHISA_TOUCH = {
  minTargetPx: 48,
  stepperBtnPx: 72,
  restBtnHeightPx: 76,
  primaryCtaHeightPx: 112,
} as const;

export const GHISA_MOTION = {
  pressMs: 120,
  numberSlideMs: 180,
  barFillMs: 250,
  waveEnterMs: 400,
  waveLoopMs: 4000,
  prPopMs: 600,
  chartBarMs: 420,
  chartBarStaggerMs: 55,
  undoWindowMs: 5000,
  longPressDelayMs: 320,
  longPressIntervalMs: 95,
  easingOut: "cubic-bezier(0.22, 1, 0.36, 1)",
  easingElastic: "cubic-bezier(0.34, 1.56, 0.64, 1)",
} as const;

export const DEFAULT_REST_SECONDS = 90;
export const DEFAULT_WEIGHT_STEP_KG = 2.5;
export const KG_TO_LB = 2.2046226218;
