// The site's theme, "light" or "dark", lives on <html data-theme>. index.html sets it before the first paint; this
// module switches it, remembers the visitor's choice, and tells React when it changes.
const KEY = "sajay-theme";
const PAGE_COLOR = { light: "#f4eae4", dark: "#1c1611" }; // --paper in styles.css, for the browser's own chrome
const system = window.matchMedia("(prefers-color-scheme: dark)");
const systemTheme = () => (system.matches ? "dark" : "light");
const listeners = new Set();

function saved() {
  try {
    const value = localStorage.getItem(KEY);
    return value === "dark" || value === "light" ? value : null;
  } catch {
    return null;
  }
}

function apply(theme) {
  if (theme === getTheme()) return;
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", PAGE_COLOR[theme]);
  for (const listener of listeners) listener();
}

export function getTheme() {
  return document.documentElement.dataset.theme === "dark" ? "dark" : "light";
}

export function toggleTheme() {
  const next = getTheme() === "dark" ? "light" : "dark";
  try {
    // Only a choice that differs from the system setting is remembered. Switching back to what the system asks for
    // forgets it, and the site follows the system again.
    if (next === systemTheme()) localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, next);
  } catch {
    // Without storage the choice lasts for this visit.
  }
  apply(next);
}

export function subscribeTheme(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

// Follow the system when it changes, unless the visitor chose otherwise; and follow a choice made in another tab.
system.addEventListener("change", () => apply(saved() || systemTheme()));
window.addEventListener("storage", (event) => {
  if (event.key === KEY) apply(saved() || systemTheme());
});
