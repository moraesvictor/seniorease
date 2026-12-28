import { isInsideApp } from "@/modules/app-bridge/app-bridge";
import { detectPlace, isApple, type InstallPlace } from "./detect";

export interface InstallPromptEvent extends Event {
  prompt: () => Promise<unknown>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

declare global {
  interface Window {
    seniorEaseInstall?: { prompt: InstallPromptEvent | null; installed: boolean };
  }
}

export interface InstallState extends InstallPlace {
  isOpenFromIcon: boolean;
  wasInstalled: boolean;
  justInstalled: boolean;
  canPrompt: boolean;
  isInviteDismissed: boolean;
  usesBrowserAnyway: boolean;
}

const CHANGE = "seniorease:install";
const INSTALLED_KEY = "seniorease:installed";
const INVITE_KEY = "seniorease:install-invite-dismissed";
const BROWSER_KEY = "seniorease:pair-in-browser";
const STANDALONE = "(display-mode: standalone)";

export const CAPTURE_SCRIPT = `(() => {
  const state = (window.seniorEaseInstall = { prompt: null, installed: false });
  const tell = () => window.dispatchEvent(new Event("${CHANGE}"));
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    state.prompt = event;
    state.installed = false;
    tell();
  });
  window.addEventListener("appinstalled", () => {
    state.prompt = null;
    state.installed = true;
    try {
      localStorage.setItem("${INSTALLED_KEY}", "true");
    } catch {}
    tell();
  });
})();`;

const isMarked = (key: string) => window.localStorage.getItem(key) !== null;
const announce = () => window.dispatchEvent(new Event(CHANGE));

function mark(key: string) {
  window.localStorage.setItem(key, "true");
  announce();
}

function isOpenFromIcon() {
  const { standalone } = window.navigator as Navigator & { standalone?: boolean };
  return isInsideApp() || standalone === true || Boolean(window.matchMedia?.(STANDALONE).matches);
}

let current: InstallState | null = null;

export function readInstallState(): InstallState {
  const captured = window.seniorEaseInstall;
  const canPrompt = Boolean(captured?.prompt);
  const next: InstallState = {
    ...detectPlace(window.navigator),
    isOpenFromIcon: isOpenFromIcon(),
    wasInstalled: !canPrompt && isMarked(INSTALLED_KEY),
    justInstalled: Boolean(captured?.installed),
    canPrompt,
    isInviteDismissed: isMarked(INVITE_KEY),
    usesBrowserAnyway: isMarked(BROWSER_KEY),
  };
  if (JSON.stringify(next) !== JSON.stringify(current)) current = next;
  return current ?? next;
}

export function watchInstallState(onChange: () => void) {
  const display = window.matchMedia?.(STANDALONE);
  if (isOpenFromIcon() && !isMarked(INSTALLED_KEY)) mark(INSTALLED_KEY);
  window.addEventListener(CHANGE, onChange);
  display?.addEventListener?.("change", onChange);
  return () => {
    window.removeEventListener(CHANGE, onChange);
    display?.removeEventListener?.("change", onChange);
  };
}

export async function askToInstall() {
  const captured = window.seniorEaseInstall;
  const event = captured?.prompt;
  if (!captured || !event) return "unavailable";
  try {
    await event.prompt();
    return (await event.userChoice).outcome;
  } catch {
    return "unavailable";
  } finally {
    if (captured.prompt === event) captured.prompt = null;
    announce();
  }
}

export const dismissInstallInvite = () => mark(INVITE_KEY);
export const pairInBrowserAnyway = () => mark(BROWSER_KEY);

export const shouldInvite = (state: InstallState) => !state.isOpenFromIcon && !state.wasInstalled;

export const shouldInstallBeforePairing = (state: InstallState) =>
  isApple(state.device) && !state.isOpenFromIcon && !state.usesBrowserAnyway;
