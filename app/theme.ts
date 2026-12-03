"use client";
import { createTheme, type Theme } from "@mui/material/styles";

declare module "@mui/material/styles" {
  interface Palette {
    customColors: {
      grey: string;
      lightGrey: string;
      chartLine: string;
      border: string;
      portalBackground: string;
      paleOrange: string;
    };
  }
  interface PaletteOptions {
    customColors?: {
      grey?: string;
      lightGrey?: string;
      chartLine?: string;
      border?: string;
      portalBackground?: string;
      paleOrange?: string;
    };
  }
  interface TypographyVariants {
    xs: React.CSSProperties;
    sm: React.CSSProperties;
    md: React.CSSProperties;
    lg: React.CSSProperties;
    xlg: React.CSSProperties;
    xl: React.CSSProperties;
    xxl: React.CSSProperties;
    xxxl: React.CSSProperties;
    h1Custom: React.CSSProperties;
    h2Custom: React.CSSProperties;
  }
  interface TypographyVariantsOptions {
    xs?: React.CSSProperties;
    sm?: React.CSSProperties;
    md?: React.CSSProperties;
    lg?: React.CSSProperties;
    xlg?: React.CSSProperties;
    xl?: React.CSSProperties;
    xxl?: React.CSSProperties;
    xxxl?: React.CSSProperties;
    h1Custom?: React.CSSProperties;
    h2Custom?: React.CSSProperties;
  }
}

declare module "@mui/material/Typography" {
  interface TypographyPropsVariantOverrides {
    xs: true;
    sm: true;
    md: true;
    lg: true;
    xlg: true;
    xl: true;
    xxl: true;
    xxxl: true;
    h1Custom: true;
    h2Custom: true;
  }
}

/**
 * Portal type scale: 11, 12, 13, 14, 16, 18, 20, 24, then 28, 32 and 40 for display text. No sizes in between.
 * 11 fine print and IDs, 12 labels and help, 13 body and controls, 14 row titles, 16 card titles, 18 dialog and step titles, 20 wizard title, 24 page title.
 */
const baseVariants = {
  body1: { fontSize: "14px" },
  body2: { fontSize: "13px" },
  subtitle1: { fontSize: "14px" },
  subtitle2: { fontSize: "13px" },
  caption: { fontSize: "12px" },
  overline: { fontSize: "11px" },
  button: { fontSize: "13px" },
  h6: { fontSize: "18px" },
  h5: { fontSize: "20px" },
  h4: { fontSize: "24px" },
  h3: { fontSize: "28px" },
  h2: { fontSize: "32px" },
  h1: { fontSize: "40px" },
};

const typographyVariants = {
  ...baseVariants,
  xs: { fontSize: "11px" },
  sm: { fontSize: "12px" },
  md: { fontSize: "14px" },
  lg: { fontSize: "16px" },
  xlg: { fontSize: "18px" },
  xl: { fontSize: "20px" },
  xxl: { fontSize: "24px" },
  xxxl: { fontSize: "28px" },
  h2Custom: { fontSize: "32px" },
  h1Custom: { fontSize: "40px" },
};

const TICK = "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='3' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M20 6 9 17l-5-5'/%3E%3C/svg%3E\") center / contain no-repeat";

const dropdownPaper = (theme: Theme) => ({
  marginTop: 6,
  maxHeight: 320,
  borderRadius: 12,
  border: `1px solid ${theme.palette.mode === "dark" ? "#303b4c" : "#e2e8f0"}`,
  backgroundColor: theme.palette.mode === "dark" ? "#161b22" : "#ffffff",
  backgroundImage: "none",
  boxShadow: theme.palette.mode === "dark" ? "0 20px 40px -16px rgba(0,0,0,0.7)" : "0 20px 40px -18px rgba(15,30,54,0.32), 0 2px 6px rgba(15,30,54,0.06)",
});

const selectedOption = (theme: Theme) => ({
  backgroundColor: theme.palette.mode === "dark" ? "rgba(244,81,59,0.15)" : "#fff3f0",
  color: theme.palette.mode === "dark" ? "#ff9c8f" : "#c8341f",
  fontWeight: 500,
});

const dropdownOption = (theme: Theme) => ({
  minHeight: 36,
  gap: 10,
  padding: "7px 10px",
  borderRadius: 8,
  fontSize: "13px",
  whiteSpace: "normal" as const,
  "&:hover, &.Mui-focusVisible": { backgroundColor: theme.palette.mode === "dark" ? "rgba(255,255,255,0.06)" : "#f4f7fb" },
  "&.Mui-selected, &.Mui-selected:hover, &.Mui-selected.Mui-focusVisible": selectedOption(theme),
});

/**
 * Shared form-control styling (both themes). Matches the AI Agents fields: 40px controls, 10px radius,
 * quiet border, coral focus, 12-13px text, sentence-case buttons.
 */
const formControlOverrides = {
  MuiOutlinedInput: {
    styleOverrides: {
      root: ({ theme }: { theme: Theme }) => ({
        minHeight: 40,
        fontSize: "13px",
        borderRadius: 10,
        backgroundColor: theme.palette.background.paper,
        "& .MuiOutlinedInput-notchedOutline": {
          borderColor: theme.palette.mode === "dark" ? "#3a4658" : "#d5dde8",
          transition: "border-color 150ms ease",
        },
        "&:hover:not(.Mui-disabled):not(.Mui-error):not(.Mui-focused) .MuiOutlinedInput-notchedOutline": {
          borderColor: theme.palette.mode === "dark" ? "#55637a" : "#aebbcc",
        },
        "&.Mui-focused .MuiOutlinedInput-notchedOutline": { borderColor: "#f05742", borderWidth: 1 },
        "&.Mui-focused": { boxShadow: "0 0 0 3px rgba(240, 87, 66, 0.12)" },
        "&.Mui-disabled": { backgroundColor: theme.palette.mode === "dark" ? "#1b222c" : "#f7f9fc" },
        // An unset select reads as a placeholder.
        "& .MuiSelect-select:has(~ .MuiSelect-nativeInput[value=''])": { color: theme.palette.text.disabled },
      }),
      input: {
        fontSize: "13px",
        padding: "9.5px 12px",
      },
      inputSizeSmall: { padding: "8px 12px" },
      multiline: { padding: "9.5px 12px" },
      inputMultiline: { padding: 0 },
    },
  },
  MuiInputLabel: {
    styleOverrides: {
      root: { fontSize: "13px", "&.Mui-focused": { color: "#f05742" } },
    },
  },
  MuiFormLabel: {
    styleOverrides: {
      root: { fontSize: "12px", fontWeight: 600, "&.Mui-focused": { color: "inherit" } },
      asterisk: { color: "#f05742" },
    },
  },
  MuiFormHelperText: {
    styleOverrides: {
      root: { fontSize: "11px", lineHeight: 1.45, marginLeft: 2, marginRight: 0, marginTop: 4 },
    },
  },
  MuiFormControlLabel: {
    styleOverrides: {
      label: { fontSize: "13px" },
    },
  },
  MuiButton: {
    defaultProps: { disableElevation: true },
    styleOverrides: {
      root: { textTransform: "none" as const, borderRadius: 10, fontWeight: 600, fontSize: "12px", boxShadow: "none" },
    },
  },
  MuiCheckbox: {
    styleOverrides: { root: { "&.Mui-checked": { color: "#f05742" } } },
  },
  MuiRadio: {
    styleOverrides: { root: { "&.Mui-checked": { color: "#f05742" } } },
  },
  MuiSwitch: {
    styleOverrides: {
      switchBase: { "&.Mui-checked": { color: "#f05742" }, "&.Mui-checked + .MuiSwitch-track": { backgroundColor: "#f05742" } },
    },
  },
  // Open dropdowns (selects and autocompletes). Other menus keep their own look.
  MuiMenu: {
    styleOverrides: {
      paper: ({ theme }: { theme: Theme }) => ({ "&:has(> [role='listbox'])": dropdownPaper(theme) }),
      list: { "&[role='listbox']": { padding: 6, display: "grid", gap: 2 } },
    },
  },
  MuiMenuItem: {
    styleOverrides: {
      root: ({ theme }: { theme: Theme }) => ({
        fontSize: "13px",
        minHeight: 36,
        "&[role='option']": {
          ...dropdownOption(theme),
          // Tick on the chosen value, unless the option draws its own.
          "&.Mui-selected:not(:has(svg, input))::after": {
            content: '""', flexShrink: 0, width: 15, height: 15, marginLeft: "auto", backgroundColor: "currentColor",
            WebkitMask: TICK, mask: TICK,
          },
        },
      }),
    },
  },
  MuiAutocomplete: {
    styleOverrides: {
      paper: ({ theme }: { theme: Theme }) => dropdownPaper(theme),
      listbox: ({ theme }: { theme: Theme }) => ({
        padding: 6,
        maxHeight: 280,
        "& .MuiAutocomplete-option.MuiAutocomplete-option": {
          ...dropdownOption(theme),
          marginBottom: 2,
          "&.Mui-focused": { backgroundColor: theme.palette.mode === "dark" ? "rgba(255,255,255,0.06)" : "#f4f7fb" },
          "&[aria-selected='true'], &[aria-selected='true'].Mui-focused": selectedOption(theme),
        },
      }),
      noOptions: { fontSize: "13px" },
      loading: { fontSize: "13px" },
    },
  },
  MuiChip: {
    styleOverrides: { root: { borderRadius: 8, fontSize: "12px" } },
  },
};

export const lightTheme = createTheme({
  palette: {
    mode: "light",
    primary: { main: "#f05742" },
    secondary: { main: "#f0f0f0" },
    background: { default: "#ffffff", paper: "#ffffff" },
    text: { primary: "#0f172a", secondary: "#475569" },
    customColors: {
      grey: "#f0f0f0",
      lightGrey: "#f0f2f5",
      chartLine: "#1976d2",
      border: "lightgray",
      portalBackground: "transparent",
      paleOrange: "#fff5f1",
    },
  },
  typography: {
    fontFamily: "Inter, Roboto, -apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif",
    ...typographyVariants,
  },
  components: {
    MuiCssBaseline: {
      styleOverrides: {
        body: {
          fontFamily: "Inter, Roboto, -apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif",
        },
      },
    },
    ...formControlOverrides,
    MuiTooltip: {
      defaultProps: {
        placement: "top",
        arrow: true,
      },
      styleOverrides: {
        tooltip: {
          backgroundColor: "#ffffff",
          color: "#333333",
          fontSize: "12px",
          fontWeight: 500,
          border: "1px solid #e0e0e0",
          borderRadius: "6px",
          boxShadow: "0px 2px 8px rgba(0, 0, 0, 0.12)",
          padding: "6px 12px",
        },
        arrow: {
          color: "#ffffff",
          "&::before": {
            border: "1px solid #e0e0e0",
          },
        },
      },
    },
  },
});

export const darkTheme = createTheme({
  palette: {
    mode: "dark",
    primary: { main: "#ffffff" },
    secondary: { main: "#1a1a1a" },
    background: { default: "#080a0b", paper: "#121517" },
    text: { primary: "#ffffff", secondary: "#cccccc" },
    customColors: {
      grey: "#424242",
      lightGrey: "#121212",
      chartLine: "#42a5f5",
      border: "#444444",
      portalBackground: "transparent",
      paleOrange: "#3a2920",
    },
  },
  typography: {
    fontFamily: "Inter, Roboto, -apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif",
    ...typographyVariants,
  },
  components: {
    MuiCssBaseline: {
      styleOverrides: {
        body: {
          fontFamily: "Inter, Roboto, -apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif",
        },
      },
    },
    ...formControlOverrides,
    MuiTooltip: {
      defaultProps: {
        placement: "top",
        arrow: true,
      },
      styleOverrides: {
        tooltip: {
          backgroundColor: "#1e1e1e",
          color: "#e0e0e0",
          fontSize: "12px",
          fontWeight: 500,
          border: "1px solid #444444",
          borderRadius: "6px",
          boxShadow: "0px 2px 8px rgba(0, 0, 0, 0.4)",
          padding: "6px 12px",
        },
        arrow: {
          color: "#1e1e1e",
          "&::before": {
            border: "1px solid #444444",
          },
        },
      },
    },
  },
});

export * from "./ix-tokens";
