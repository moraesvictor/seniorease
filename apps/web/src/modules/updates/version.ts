import { API_URL, timeoutSignal, WAKE_TIMEOUT_MS } from "@/lib/api-client";
import { readToken } from "@/modules/care/session";

export const APP_VERSION = process.env.NEXT_PUBLIC_APP_VERSION ?? "local";

export async function publishedVersion(): Promise<string | null> {
  try {
    const response = await fetch("/version", { cache: "no-store", signal: timeoutSignal(WAKE_TIMEOUT_MS) });
    const { version } = (await response.json()) as { version?: unknown };
    return response.ok && typeof version === "string" ? version : null;
  } catch {
    return null;
  }
}

export async function apiAnswers() {
  const token = readToken();
  try {
    const { ok, status } = await fetch(`${API_URL}/care/me`, {
      cache: "no-store",
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      signal: timeoutSignal(WAKE_TIMEOUT_MS),
    });
    return ok || status === 401;
  } catch {
    return false;
  }
}
