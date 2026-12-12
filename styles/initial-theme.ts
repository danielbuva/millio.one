// Run synchronously before the journal is parsed, even on a static demo load.
export const initialTheme = `try {
  const { dataset } = document.documentElement;
  const theme = localStorage.getItem("theme");
  const color = localStorage.getItem("color");
  if (theme === "light" || theme === "dim") dataset.theme = theme;
  if (/^[0-6]$/.test(color)) dataset.color = color;
} catch {}`;
