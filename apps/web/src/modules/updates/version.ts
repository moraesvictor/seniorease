import { timeoutSignal, WAKE_TIMEOUT_MS } from "@/lib/api-client";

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
