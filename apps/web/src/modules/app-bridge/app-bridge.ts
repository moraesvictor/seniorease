import type { CareDay, CareOverview } from "@seniorease/domain";
import { useSyncExternalStore } from "react";

type SiteMessage =
  | { type: "session"; access: "device"; token: string; personId: string }
  | { type: "session"; access: "account" | null }
  | { type: "doses-changed" }
  | { type: "open-alarm-settings" };

interface AppMessage {
  type?: unknown;
  ready?: unknown;
  problems?: unknown;
}

declare global {
  interface Window {
    SeniorEaseApp?: { platform: string; version: string };
    ReactNativeWebView?: { postMessage: (message: string) => void };
  }
}

const APP_EVENT = "seniorease:app";

let lastSession: string | null = null;
let lastDay: string | null = null;

export const isInsideApp = () =>
  typeof window !== "undefined" && Boolean(window.SeniorEaseApp && window.ReactNativeWebView);

const neverChanges = () => () => undefined;

export const useInsideApp = () => useSyncExternalStore(neverChanges, isInsideApp, () => false);

function send(message: SiteMessage) {
  if (isInsideApp()) window.ReactNativeWebView?.postMessage(JSON.stringify(message));
}

export function announceSession({ access, personId }: Pick<CareOverview, "access" | "personId">, token: string) {
  if (!isInsideApp()) return;
  const session = [access, personId, access === "device" && token].join("|");
  if (session === lastSession) return;
  lastSession = session;
  send(access === "device" ? { type: "session", access, token, personId } : { type: "session", access: "account" });
}

export function announceSessionEnd() {
  lastSession = null;
  lastDay = null;
  send({ type: "session", access: null });
}

export function announceDay({ personId, date, timeZone, doses, fromYesterday = [] }: CareDay) {
  if (!isInsideApp()) return;
  const day = JSON.stringify([
    personId,
    date,
    timeZone,
    [...fromYesterday, ...doses].map((dose) => [
      dose.medicationId,
      dose.scheduledFor,
      dose.time,
      dose.name,
      dose.instructions,
      dose.confirmedBy !== null,
      dose.snooze?.until,
    ]),
  ]);
  if (lastDay !== null && lastDay !== day) send({ type: "doses-changed" });
  lastDay = day;
}

export const openAlarmSettings = () => send({ type: "open-alarm-settings" });

export function onAppMessage(type: string, handle: (message: AppMessage) => void) {
  if (!isInsideApp()) return () => undefined;
  function receive(event: Event) {
    const message = (event as CustomEvent<AppMessage | null>).detail;
    if (message?.type === type) handle(message);
  }
  window.addEventListener(APP_EVENT, receive);
  return () => window.removeEventListener(APP_EVENT, receive);
}
