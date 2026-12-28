const FONT_SCALES = { small: "1", medium: "1.25", large: "1.5", "extra-large": "2" };
const SPACING_SCALES = { comfortable: "1", relaxed: "1.25", spacious: "1.5" };

function readSettings() {
  try {
    return JSON.parse(window.localStorage.getItem("seniorease:accessibility-settings")) ?? {};
  } catch {
    return {};
  }
}

const settings = readSettings();
const root = document.documentElement;
root.style.setProperty("--font-scale", FONT_SCALES[settings.fontScale] ?? FONT_SCALES.medium);
root.style.setProperty("--spacing-scale", SPACING_SCALES[settings.spacingScale] ?? SPACING_SCALES.comfortable);
root.dataset.contrast = settings.contrastLevel ?? "normal";

function retry() {
  const button = document.querySelector("button");
  if (button.getAttribute("aria-disabled") === "true") return;
  button.setAttribute("aria-disabled", "true");
  button.textContent = "Tentando de novo...";
  document.querySelector("#status").textContent = "Isso pode levar até 1 minuto.";
  window.location.reload();
}

document.addEventListener("DOMContentLoaded", () => {
  const isRepeated = window.performance.getEntriesByType("navigation")[0]?.type === "reload";
  if (isRepeated) document.querySelector("#status").textContent = "Ainda não deu certo.";
  document.querySelector("button").addEventListener("click", retry);
  window.addEventListener("online", retry);
});
