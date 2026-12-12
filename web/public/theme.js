(() => {
  const root = document.documentElement;
  try {
    root.dataset.theme = localStorage.getItem("applytrack-theme") || "system";
  } catch {
    root.dataset.theme = "system";
  }
  const media = matchMedia("(prefers-color-scheme: dark)");
  function apply() {
    root.dataset.scheme =
      root.dataset.theme === "dark" ||
      (root.dataset.theme === "system" && media.matches)
        ? "dark"
        : "light";
  }
  apply();
  media.addEventListener("change", apply);
  new MutationObserver(apply).observe(root, {
    attributes: true,
    attributeFilter: ["data-theme"],
  });
})();
