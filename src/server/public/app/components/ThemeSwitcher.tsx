import { useTheme, type Theme } from "../hooks/useTheme";

const themes: { value: Theme; label: string; icon: string }[] = [
  { value: "fantasy", label: "Fantasy", icon: "fa-wand-magic-sparkles" },
  { value: "aqua", label: "Aqua", icon: "fa-water" },
  { value: "garden", label: "Garden", icon: "fa-leaf" },
  { value: "lemonade", label: "Lemonade", icon: "fa-lemon" },
];

/**
 * Theme switcher dropdown component
 */
export function ThemeSwitcher() {
  const { theme, setTheme } = useTheme();

  return (
    <div className="dropdown dropdown-end">
      <div tabIndex={0} role="button" className="btn btn-ghost gap-2">
        <i className="fa-solid fa-palette"></i>
        <span className="hidden sm:inline">Theme</span>
        <i className="fa-solid fa-chevron-down"></i>
      </div>
      <ul
        tabIndex={0}
        className="dropdown-content menu bg-base-200 rounded-box z-[1] w-52 p-2 shadow-lg mt-4"
      >
        {themes.map((t) => (
          <li key={t.value}>
            <button
              onClick={() => setTheme(t.value)}
              className={theme === t.value ? "active" : ""}
            >
              <i className={`fa-solid ${t.icon}`}></i>
              {t.label}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
