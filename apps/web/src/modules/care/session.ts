export type Access = "account" | "device";

const TOKEN_KEY = "seniorease:token";
const ACCESS_KEY = "seniorease:access";
const PERSON_KEY = "seniorease:family-person";

export const hasToken = () => window.localStorage.getItem(TOKEN_KEY) !== null;

export function readAccess(): Access | null {
  const access = window.localStorage.getItem(ACCESS_KEY);
  return access === "account" || access === "device" ? access : null;
}

export const rememberAccess = (access: Access) => window.localStorage.setItem(ACCESS_KEY, access);

export function startSession(token: string, access: Access) {
  window.localStorage.setItem(TOKEN_KEY, token);
  rememberAccess(access);
}

export const dropToken = () => window.localStorage.removeItem(TOKEN_KEY);

export function endSession() {
  dropToken();
  window.localStorage.removeItem(ACCESS_KEY);
}

export const readChosenPerson = () => window.localStorage.getItem(PERSON_KEY);

export const chooseFamilyPerson = (personId: string) => window.localStorage.setItem(PERSON_KEY, personId);

export function forgetAccount() {
  endSession();
  window.localStorage.removeItem(PERSON_KEY);
}

export function forgetUnlinkedDevice() {
  if (!hasToken()) window.localStorage.removeItem(ACCESS_KEY);
}
