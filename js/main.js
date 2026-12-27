document.addEventListener("DOMContentLoaded", () => {
  applyTheme();
  initAuth();

  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("sw.js", { scope: "./" }).catch(console.error);
  }

  render();
});
