import { useEffect, useState } from "react";

/**
 * Available DaisyUI themes
 */
export type Theme = "fantasy" | "aqua" | "garden" | "lemonade";

const THEME_KEY = "digimon-theme";

/**
 * Hook for managing DaisyUI theme switching
 * Theme is persisted in localStorage
 */
export function useTheme() {
  const [theme, setThemeState] = useState<Theme>(() => {
    const saved = localStorage.getItem(THEME_KEY);
    return (saved as Theme) || "fantasy";
  });

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem(THEME_KEY, theme);
  }, [theme]);

  const setTheme = (newTheme: Theme) => {
    setThemeState(newTheme);
  };

  return { theme, setTheme };
}
