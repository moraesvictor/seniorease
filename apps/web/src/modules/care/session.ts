import { announceSessionEnd } from "@/modules/app-bridge/app-bridge";
import { forgetPersonDrafts } from "./family/person-draft";

export type Access = "account" | "device";

const TOKEN_KEY = "seniorease:token";
const ACCESS_KEY = "seniorease:access";
const PERSON_KEY = "seniorease:family-person";
const RETURN_KEY = "seniorease:return-to";
const HOME = "/family";

export const readToken = () => window.localStorage.getItem(TOKEN_KEY);

export const hasToken = () => readToken() !== null;

export const isCurrentToken = (token: unknown) => readToken() === token;

export function readAccess(): Access | null {
  const access = window.localStorage.getItem(ACCESS_KEY);
  return access === "account" || access === "device" ? access : null;
}

export const rememberAccess = (access: Access) => window.localStorage.setItem(ACCESS_KEY, access);

export function startPath() {
  if (readAccess() === "device") return "/today";
  return hasToken() ? HOME : "/";
}

export function startSession(token: string, access: Access) {
  window.localStorage.setItem(TOKEN_KEY, token);
  rememberAccess(access);
}

export function dropToken() {
  if (hasToken()) announceSessionEnd();
  window.localStorage.removeItem(TOKEN_KEY);
}

export function endSession() {
  dropToken();
  window.localStorage.removeItem(ACCESS_KEY);
  window.sessionStorage.removeItem(RETURN_KEY);
}

export function expireSession(path: string) {
  endSession();
  window.sessionStorage.setItem(RETURN_KEY, path);
}

export const sessionExpired = () => window.sessionStorage.getItem(RETURN_KEY) !== null;

export function internalPath(path: string | null) {
  if (!path?.startsWith("/")) return HOME;
  const { origin, pathname, search } = new URL(path, window.location.origin);
  const isInternal = origin === window.location.origin && /^\/(family|dashboard|profile|tasks)(\/|$)/.test(pathname);
  return isInternal ? `${pathname}${search}` : HOME;
}

export function takeReturnPath() {
  const path = window.sessionStorage.getItem(RETURN_KEY);
  window.sessionStorage.removeItem(RETURN_KEY);
  return internalPath(path);
}

export const readChosenPerson = () => window.localStorage.getItem(PERSON_KEY);

export const chooseFamilyPerson = (personId: string) => window.localStorage.setItem(PERSON_KEY, personId);

export function signOut() {
  endSession();
  forgetPersonDrafts();
}

export function forgetAccount() {
  signOut();
  window.localStorage.removeItem(PERSON_KEY);
}

export function forgetUnlinkedDevice() {
  if (!hasToken()) window.localStorage.removeItem(ACCESS_KEY);
}
