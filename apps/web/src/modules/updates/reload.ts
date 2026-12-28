type ReloadReason = "new-version" | "missing-file";

const PAUSE_MS = 30 * 60_000;

const storageKey = (reason: ReloadReason) => `seniorease:reloaded:${reason}`;

export function canReloadAlone(reason: ReloadReason) {
  const reloadedAt = Number(window.sessionStorage.getItem(storageKey(reason)) ?? 0);
  return Math.abs(Date.now() - reloadedAt) >= PAUSE_MS;
}

export function reload(reason: ReloadReason) {
  window.sessionStorage.setItem(storageKey(reason), String(Date.now()));
  window.location.reload();
}
