"use client";
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { ThemeProvider as MuiThemeProvider, CssBaseline, GlobalStyles } from "@mui/material";
import { lightTheme, darkTheme, cssVariables } from "@/app/theme";

type ThemeMode = "light" | "dark";

interface ThemeContextValue {
  themeMode: ThemeMode;
  toggleTheme: () => void;
  setThemeMode: (mode: ThemeMode) => void;
}

const STORAGE_KEY = "ix-theme-mode";
const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);

/**
 * Token CSS variables for both modes, emitted once. Light lives on :root and dark on
 * html[data-theme-mode="dark"], so the server render and the first client render are
 * identical regardless of the persisted mode (no hydration mismatch).
 */
const tokenStyles = {
  ":root": { ...cssVariables("light"), colorScheme: "light" },
  'html[data-theme-mode="dark"]': { ...cssVariables("dark"), colorScheme: "dark" },
} as const;

export function ThemeContextProvider({ children }: Readonly<{ children: React.ReactNode }>) {
  // Always "light" for the first render so SSR and hydration match; the stored mode is applied after mount.
  const [themeMode, setThemeModeState] = useState<ThemeMode>("light");

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(STORAGE_KEY);
      // Deliberate: restore the saved mode after hydration so SSR and the first client render match.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (stored === "dark" || stored === "light") setThemeModeState(stored);
    } catch {
      // storage unavailable (private mode / blocked) — keep light
    }
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme-mode", themeMode);
  }, [themeMode]);

  const setThemeMode = useCallback((mode: ThemeMode) => {
    setThemeModeState(mode);
    try {
      window.localStorage.setItem(STORAGE_KEY, mode);
    } catch {
      // ignore
    }
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeMode(themeMode === "light" ? "dark" : "light");
  }, [setThemeMode, themeMode]);

  const theme = themeMode === "light" ? lightTheme : darkTheme;
  const value = useMemo(() => ({ themeMode, toggleTheme, setThemeMode }), [themeMode, toggleTheme, setThemeMode]);

  return (
    <ThemeContext.Provider value={value}>
      <MuiThemeProvider theme={theme}>
        <CssBaseline />
        <GlobalStyles styles={tokenStyles} />
        {children}
      </MuiThemeProvider>
    </ThemeContext.Provider>
  );
}

export function useThemeContext(): ThemeContextValue {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error("useThemeContext must be used within ThemeContextProvider");
  }
  return context;
}
