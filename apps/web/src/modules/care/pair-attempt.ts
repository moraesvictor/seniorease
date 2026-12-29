import { newAttemptId } from "@/lib/attempt";

interface PairAttempt {
  code: string;
  personName: string;
  attemptId: string;
  startedAt: number;
}

const KEY = "seniorease:pair-attempt";
const VALIDITY_MS = 10 * 60_000;

export function readPairAttempt(code: string): PairAttempt | null {
  try {
    const saved = JSON.parse(window.localStorage.getItem(KEY) ?? "null") as PairAttempt | null;
    const age = Date.now() - (saved?.startedAt ?? 0);
    return saved?.code === code && age >= 0 && age < VALIDITY_MS ? saved : null;
  } catch {
    return null;
  }
}

export function startPairAttempt(code: string, personName: string): PairAttempt {
  const attempt = readPairAttempt(code) ?? { code, personName, attemptId: newAttemptId(), startedAt: Date.now() };
  window.localStorage.setItem(KEY, JSON.stringify(attempt));
  return attempt;
}

export const forgetPairAttempt = () => window.localStorage.removeItem(KEY);
