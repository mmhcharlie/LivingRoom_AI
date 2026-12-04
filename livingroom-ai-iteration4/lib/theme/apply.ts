/** Apply and remember the theme choice ("system" follows the device). Browser-only. */
export function applyTheme(t: "light" | "dark" | "system") {
  try {
    if (t === "system") localStorage.removeItem("lr-theme");
    else localStorage.setItem("lr-theme", t);
  } catch {
    /* private mode — still switches for this visit */
  }
  const resolved = t === "system" ? (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light") : t;
  document.documentElement.setAttribute("data-theme", resolved);
}
