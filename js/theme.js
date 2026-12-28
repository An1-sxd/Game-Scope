// Run synchronously in the head so the first paint uses the saved theme.
(() => {
  const root = document.documentElement;
  const sun = '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>';
  const moon = '<path d="M21 13A9 9 0 0 1 11 3a9 9 0 1 0 10 10Z"/>';
  let button;

  function apply(theme, save) {
    root.dataset.theme = theme;
    if (button) {
      const light = theme === "light";
      button.querySelector("svg").innerHTML = light ? moon : sun;
      button.setAttribute("aria-label", light ? "Passer au thème sombre" : "Passer au thème clair");
    }
    if (save) {
      try {
        localStorage.setItem("theme", theme);
      } catch {
        // The toggle still works when the browser blocks storage.
      }
    }
  }

  function restore() {
    let saved;
    try {
      saved = localStorage.getItem("theme");
    } catch {
      apply(root.dataset.theme || "dark", false);
      return;
    }
    const theme = saved === "light" ? "light" : "dark";
    apply(theme, saved !== theme);
  }

  restore();
  document.addEventListener("DOMContentLoaded", () => {
    button = document.getElementById("theme");
    apply(root.dataset.theme, false);
    button.addEventListener("click", () => {
      apply(root.dataset.theme === "light" ? "dark" : "light", true);
    });
  });
  window.addEventListener("pageshow", (event) => {
    if (event.persisted) restore();
  });
})();
