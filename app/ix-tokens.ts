/** Design tokens (ported from the premium revamp): scales, layout/motion constants and --ix-* CSS variables. */
import { alpha } from "@mui/material/styles";

export const brand = {
  25: "#FFF8F6",
  50: "#FFF1ED",
  100: "#FFE4DC",
  200: "#FFC9B9",
  300: "#FFA48D",
  400: "#F97A62",
  500: "#F05742", // logo coral — decorative only
  600: "#D4402A", // primary (AA with white)
  700: "#B83523", // hover
  800: "#9E2C1C", // pressed
  900: "#7A2416",
} as const;

export const neutral = {
  0: "#FFFFFF",
  25: "#FCFCFD",
  50: "#F8FAFC",
  100: "#F1F5F9",
  150: "#EAEFF5",
  200: "#E2E8F0",
  300: "#CBD5E1",
  400: "#94A3B8",
  500: "#64748B",
  600: "#475569",
  700: "#334155",
  800: "#1E293B",
  850: "#172033",
  900: "#0F172A",
  950: "#0B1120",
} as const;

/** Dark-surface ramp (used only by the dark theme). */
export const ink = {
  bg: "#0D1117",
  surface: "#141A23",
  raised: "#1A212C",
  hover: "#212A37",
  border: "#2A3442",
  borderStrong: "#3A4555",
  text: "#E6EAF0",
  textSecondary: "#A6B0BF",
  textMuted: "#7D8899",
} as const;

export type SemanticTone = "success" | "warning" | "error" | "info" | "neutral" | "brand";

interface ToneSwatch {
  main: string;
  hover: string;
  /** soft background (chips, banners, row highlight) */
  soft: string;
  /** border for soft surfaces */
  border: string;
  /** text on soft background */
  text: string;
}

export const semanticLight: Record<SemanticTone, ToneSwatch> = {
  brand: { main: brand[600], hover: brand[700], soft: brand[50], border: brand[200], text: brand[700] },
  success: { main: "#15803D", hover: "#166534", soft: "#ECFDF3", border: "#ABEFC6", text: "#067647" },
  warning: { main: "#B45309", hover: "#92400E", soft: "#FFFAEB", border: "#FEDF89", text: "#B54708" },
  error: { main: "#BE123C", hover: "#9F1239", soft: "#FFF1F3", border: "#FECDD6", text: "#C01048" },
  info: { main: "#1D4ED8", hover: "#1E40AF", soft: "#EFF4FF", border: "#C7D7FE", text: "#1D4ED8" },
  neutral: { main: neutral[600], hover: neutral[700], soft: neutral[100], border: neutral[200], text: neutral[700] },
};

export const semanticDark: Record<SemanticTone, ToneSwatch> = {
  brand: { main: brand[600], hover: brand[500], soft: "#2E1A16", border: "#5A2A20", text: brand[300] },
  success: { main: "#22C55E", hover: "#16A34A", soft: "#0F2A1C", border: "#1F5133", text: "#75E0A2" },
  warning: { main: "#F59E0B", hover: "#D97706", soft: "#2D2210", border: "#5C4416", text: "#FCD34D" },
  error: { main: "#FB7185", hover: "#F43F5E", soft: "#2F1419", border: "#5F2430", text: "#FDA4AF" },
  info: { main: "#60A5FA", hover: "#3B82F6", soft: "#132338", border: "#1F3D63", text: "#93C5FD" },
  neutral: { main: ink.textSecondary, hover: ink.text, soft: ink.raised, border: ink.border, text: ink.text },
};

export const fontFamily = {
  sans: "'Inter', 'Segoe UI', -apple-system, BlinkMacSystemFont, Roboto, 'Helvetica Neue', Arial, sans-serif",
  mono: "'JetBrains Mono', 'SFMono-Regular', Menlo, Consolas, 'Liberation Mono', monospace",
} as const;

/** Type scale (px). Body copy is 13–14px; table cells 13px; meta 12px. */
export const typeScale = {
  display: { fontSize: 28, lineHeight: 1.2, fontWeight: 700, letterSpacing: "-0.02em" },
  h1: { fontSize: 24, lineHeight: 1.25, fontWeight: 700, letterSpacing: "-0.015em" },
  h2: { fontSize: 20, lineHeight: 1.3, fontWeight: 650, letterSpacing: "-0.01em" },
  h3: { fontSize: 18, lineHeight: 1.35, fontWeight: 600, letterSpacing: "-0.01em" },
  h4: { fontSize: 16, lineHeight: 1.4, fontWeight: 600, letterSpacing: "-0.005em" },
  title: { fontSize: 16, lineHeight: 1.4, fontWeight: 600 },
  body: { fontSize: 14, lineHeight: 1.55, fontWeight: 400 },
  bodySm: { fontSize: 13, lineHeight: 1.5, fontWeight: 400 },
  label: { fontSize: 13, lineHeight: 1.4, fontWeight: 500 },
  caption: { fontSize: 12, lineHeight: 1.45, fontWeight: 400 },
  overline: { fontSize: 11, lineHeight: 1.4, fontWeight: 600, letterSpacing: "0.06em", textTransform: "uppercase" as const },
} as const;

export const radius = { xs: 4, sm: 6, md: 8, lg: 12, xl: 16, pill: 999 } as const;

export const shadow = {
  none: "none",
  xs: "0 1px 2px rgba(15, 23, 42, 0.05)",
  sm: "0 1px 3px rgba(15, 23, 42, 0.08), 0 1px 2px rgba(15, 23, 42, 0.04)",
  md: "0 4px 12px -2px rgba(15, 23, 42, 0.08), 0 2px 4px -2px rgba(15, 23, 42, 0.05)",
  lg: "0 12px 24px -6px rgba(15, 23, 42, 0.12), 0 4px 8px -4px rgba(15, 23, 42, 0.06)",
  overlay: "0 24px 48px -12px rgba(15, 23, 42, 0.22)",
  focus: `0 0 0 3px ${alpha(brand[500], 0.28)}`,
  focusError: `0 0 0 3px ${alpha(semanticLight.error.main, 0.2)}`,
} as const;

export const motion = {
  duration: { instant: 80, fast: 140, base: 200, slow: 320, page: 420 },
  easing: {
    standard: "cubic-bezier(0.2, 0, 0, 1)",
    emphasized: "cubic-bezier(0.3, 0, 0, 1)",
    decelerate: "cubic-bezier(0, 0, 0, 1)",
    accelerate: "cubic-bezier(0.3, 0, 1, 1)",
  },
} as const;

/** Table / list density presets (row height in px). */
export const density = {
  compact: { rowHeight: 36, cellPaddingY: 6, cellPaddingX: 12 },
  standard: { rowHeight: 44, cellPaddingY: 10, cellPaddingX: 16 },
  comfortable: { rowHeight: 56, cellPaddingY: 16, cellPaddingX: 16 },
} as const;
export type Density = keyof typeof density;

/** Standard icon sizes (lucide-react `size` prop). Stroke width is always ICON_STROKE. */
export const iconSize = { xs: 12, sm: 14, md: 16, lg: 18, xl: 20, xxl: 24 } as const;
export const ICON_STROKE = 1.75;

export const layout = {
  headerHeight: 64,
  sidebarCollapsed: 68,
  sidebarExpanded: 248,
  drawerWidth: 560,
  drawerWidthWide: 760,
  contentMaxWidth: 1440,
} as const;

export const tokens = {
  brand,
  neutral,
  ink,
  semanticLight,
  semanticDark,
  fontFamily,
  typeScale,
  radius,
  shadow,
  motion,
  density,
  iconSize,
  layout,
} as const;

/* ────────────────────────────────────────────────────────────────────────── */
/* CSS variables (consumed by CSS modules + Tailwind)                         */
/* ────────────────────────────────────────────────────────────────────────── */

type Mode = "light" | "dark";

/** `--ix-*` variables for one mode. ThemeContext injects light on :root and dark on html[data-theme-mode="dark"]. */
export function cssVariables(mode: Mode): Record<string, string> {
  const s = mode === "dark" ? semanticDark : semanticLight;
  const dark = mode === "dark";
  const v: Record<string, string> = {
    "--ix-font-sans": fontFamily.sans,
    "--ix-font-mono": fontFamily.mono,

    "--ix-primary": brand[600],
    "--ix-primary-hover": dark ? brand[500] : brand[700],
    "--ix-primary-active": dark ? brand[400] : brand[800],
    "--ix-primary-contrast": "#FFFFFF",
    "--ix-primary-soft": s.brand.soft,
    "--ix-primary-soft-hover": dark ? "#3A2019" : brand[100],
    "--ix-primary-border": s.brand.border,
    "--ix-primary-text": s.brand.text,
    "--ix-brand-accent": brand[500],
    "--ix-focus-ring": dark ? alpha(brand[400], 0.45) : alpha(brand[500], 0.28),

    "--ix-bg": dark ? ink.bg : neutral[50],
    "--ix-surface": dark ? ink.surface : neutral[0],
    "--ix-surface-raised": dark ? ink.raised : neutral[0],
    "--ix-surface-sunken": dark ? ink.bg : neutral[50],
    "--ix-surface-hover": dark ? ink.hover : neutral[50],
    "--ix-surface-selected": s.brand.soft,
    "--ix-sidebar": dark ? ink.surface : neutral[0],

    "--ix-text": dark ? ink.text : neutral[900],
    "--ix-text-secondary": dark ? ink.textSecondary : neutral[600],
    "--ix-text-muted": dark ? ink.textMuted : neutral[500],
    "--ix-text-disabled": dark ? "#5B6575" : neutral[400],
    "--ix-text-inverse": dark ? neutral[900] : "#FFFFFF",

    "--ix-border": dark ? ink.border : neutral[200],
    "--ix-border-strong": dark ? ink.borderStrong : neutral[300],
    "--ix-border-subtle": dark ? "#202834" : neutral[100],
    "--ix-divider": dark ? "#202834" : neutral[150],

    "--ix-radius-xs": `${radius.xs}px`,
    "--ix-radius-sm": `${radius.sm}px`,
    "--ix-radius-md": `${radius.md}px`,
    "--ix-radius-lg": `${radius.lg}px`,
    "--ix-radius-xl": `${radius.xl}px`,

    "--ix-shadow-xs": dark ? "0 1px 2px rgba(0,0,0,0.4)" : shadow.xs,
    "--ix-shadow-sm": dark ? "0 1px 3px rgba(0,0,0,0.45)" : shadow.sm,
    "--ix-shadow-md": dark ? "0 4px 12px -2px rgba(0,0,0,0.5)" : shadow.md,
    "--ix-shadow-lg": dark ? "0 12px 24px -6px rgba(0,0,0,0.55)" : shadow.lg,
    "--ix-shadow-overlay": dark ? "0 24px 48px -12px rgba(0,0,0,0.6)" : shadow.overlay,

    "--ix-ease": motion.easing.standard,
    "--ix-ease-emphasized": motion.easing.emphasized,
    "--ix-dur-fast": `${motion.duration.fast}ms`,
    "--ix-dur-base": `${motion.duration.base}ms`,
    "--ix-dur-slow": `${motion.duration.slow}ms`,
  };
  (Object.keys(s) as SemanticTone[]).forEach((tone) => {
    v[`--ix-${tone}`] = s[tone].main;
    v[`--ix-${tone}-hover`] = s[tone].hover;
    v[`--ix-${tone}-soft`] = s[tone].soft;
    v[`--ix-${tone}-border`] = s[tone].border;
    v[`--ix-${tone}-text`] = s[tone].text;
  });
  return v;
}

/* ────────────────────────────────────────────────────────────────────────── */
/* MUI module augmentation                                                    */
/* ────────────────────────────────────────────────────────────────────────── */
