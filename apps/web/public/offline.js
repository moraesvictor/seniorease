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

const RETRY_KEY = "seniorease:offline-retry";
const FIRST_WAIT_MS = 1_000;
const LONGEST_WAIT_MS = 60_000;
const SERVER_WAIT_MS = 75_000;
const RECENT_MS = 2 * LONGEST_WAIT_MS;

function takeLastRetry() {
  try {
    const last = JSON.parse(window.sessionStorage.getItem(RETRY_KEY));
    window.sessionStorage.removeItem(RETRY_KEY);
    return last && Math.abs(Date.now() - last.at) < RECENT_MS ? last : null;
  } catch {
    return null;
  }
}

const lastRetry = takeLastRetry();
let failures = lastRetry?.failures ?? 0;
let isLeaving = false;
let timer;
let search;

function openAgain(retry) {
  isLeaving = true;
  pause();
  try {
    window.sessionStorage.setItem(RETRY_KEY, JSON.stringify({ ...retry, at: Date.now() }));
  } finally {
    window.location.reload();
  }
}

async function siteAnswers(signal) {
  try {
    const response = await fetch("/version", { cache: "no-store", signal });
    return response.ok && typeof (await response.json()).version === "string";
  } catch {
    return false;
  }
}

function pause() {
  clearTimeout(timer);
  search?.abort();
}

function waitForNext() {
  pause();
  if (isLeaving || document.visibilityState !== "visible") return;
  timer = setTimeout(lookForSite, Math.min(FIRST_WAIT_MS * 2 ** failures, LONGEST_WAIT_MS));
}

async function lookForSite() {
  pause();
  if (isLeaving || document.visibilityState !== "visible") return;
  const current = new AbortController();
  search = current;
  const limit = setTimeout(() => current.abort(), SERVER_WAIT_MS);
  const hasAnswer = await siteAnswers(current.signal);
  clearTimeout(limit);
  if (isLeaving || search !== current || document.visibilityState !== "visible") return;
  failures += 1;
  if (hasAnswer) openAgain({ failures });
  else waitForNext();
}

function startOver() {
  failures = 0;
  void lookForSite();
}

function handleClick() {
  const button = document.querySelector("button");
  if (button.getAttribute("aria-disabled") === "true") return;
  button.setAttribute("aria-disabled", "true");
  button.textContent = "Tentando de novo...";
  document.querySelector("#status").textContent = "Isso pode levar até 1 minuto.";
  openAgain({ failures: 0, wasAsked: true });
}

function leave() {
  isLeaving = true;
  pause();
}

document.addEventListener("DOMContentLoaded", () => {
  if (lastRetry?.wasAsked) document.querySelector("#status").textContent = "Ainda não deu certo.";
  document.querySelector("button").addEventListener("click", handleClick);
  window.addEventListener("online", startOver);
  window.addEventListener("beforeunload", leave);
  window.addEventListener("pagehide", leave);
  window.addEventListener("pageshow", ({ persisted }) => {
    if (!persisted) return;
    isLeaving = false;
    startOver();
  });
  document.addEventListener("visibilitychange", () => (document.visibilityState === "visible" ? startOver() : pause()));
  waitForNext();
});
