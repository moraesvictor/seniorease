import { isTimeZone } from "@seniorease/domain";

export interface PersonDraft {
  name: string;
  relationship: string;
  timeZone: string;
  attemptId?: string;
}

const PREFIX = "seniorease:new-person-draft:";
const VALIDITY = 7 * 24 * 60 * 60_000;
const MAX_LENGTH = 200;

const ATTEMPT = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

const isText = (value: unknown): value is string => typeof value === "string" && value.length <= MAX_LENGTH;

function attempt<T>(action: () => T): T | null {
  try {
    return action();
  } catch {
    return null;
  }
}

function parseDraft(text: string | null): PersonDraft | null {
  const stored: unknown = text && attempt(() => JSON.parse(text));
  if (!stored || typeof stored !== "object") return null;
  const { name, relationship, timeZone, attemptId, savedAt } = stored as Record<string, unknown>;
  if (!isText(name) || !isText(relationship) || !isTimeZone(timeZone) || typeof savedAt !== "number") return null;
  const age = Date.now() - savedAt;
  if (age < 0 || age >= VALIDITY) return null;
  return { name, relationship, timeZone, ...(isText(attemptId) && ATTEMPT.test(attemptId) && { attemptId }) };
}

export function readPersonDraft(accountId: string): PersonDraft | null {
  return attempt(() => {
    const drafts = Object.keys(window.localStorage).filter((key) => key.startsWith(PREFIX));
    for (const key of drafts) {
      if (!parseDraft(window.localStorage.getItem(key))) window.localStorage.removeItem(key);
    }
    return parseDraft(window.localStorage.getItem(PREFIX + accountId));
  });
}

export function savePersonDraft(accountId: string, { name, relationship, timeZone, attemptId }: PersonDraft) {
  if (!name.trim() && !relationship.trim()) return forgetPersonDraft(accountId);
  const text = JSON.stringify({ name, relationship, timeZone, attemptId, savedAt: Date.now() });
  attempt(() => window.localStorage.setItem(PREFIX + accountId, text));
}

export function forgetPersonDraft(accountId: string) {
  attempt(() => window.localStorage.removeItem(PREFIX + accountId));
}

export function forgetPersonDrafts() {
  attempt(() => {
    for (const key of Object.keys(window.localStorage)) {
      if (key.startsWith(PREFIX)) window.localStorage.removeItem(key);
    }
  });
}
