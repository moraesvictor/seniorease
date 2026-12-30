import type { AlarmProblem } from "../modules/medication-alarm";
import { originOf } from "./navigation";

export type SiteMessage =
  | { type: "session"; access: "device"; token: string; personId: string }
  | { type: "session"; access: "account" | null }
  | { type: "doses-changed" }
  | { type: "open-alarm-settings" }
  | { type: "page-ready" };

export type AppEvent =
  | { type: "doses-changed" }
  | { type: "alarm-status"; ready: boolean; problems: AlarmProblem[] };

const isText = (value: unknown): value is string => typeof value === "string" && value.length > 0;

export function readMessage(data: string, sender: string, site: string): SiteMessage | null {
  const origin = originOf(sender);
  if (origin === null || origin !== originOf(site)) return null;
  let message: Record<string, unknown> | null;
  try {
    message = JSON.parse(data);
  } catch {
    return null;
  }
  switch (message?.type) {
    case "doses-changed":
    case "open-alarm-settings":
    case "page-ready":
      return { type: message.type };
    case "session":
      return readSession(message);
    default:
      return null;
  }
}

function readSession({ access, token, personId }: Record<string, unknown>): SiteMessage | null {
  if (access === null || access === "account") return { type: "session", access };
  if (access !== "device" || !isText(token) || !isText(personId)) return null;
  if (!/^[\w-]+$/.test(personId) || /\s/.test(token)) return null;
  return { type: "session", access, token, personId };
}

export const startScript = (version: string) =>
  `window.SeniorEaseApp = ${JSON.stringify({ platform: "android", version })}; true;`;

export const eventScript = (detail: AppEvent) =>
  `window.dispatchEvent(new CustomEvent("seniorease:app", { detail: ${JSON.stringify(detail)} })); true;`;

export const TODAY_SCRIPT = `
  if (location.pathname === "/today") scrollTo(0, 0);
  else location.assign("/today");
  true;`;

export const READY_SCRIPT = `
  if (document.querySelector('script[src*="/_next/"]')) {
    window.ReactNativeWebView.postMessage(JSON.stringify({ type: "page-ready" }));
  }
  true;`;
