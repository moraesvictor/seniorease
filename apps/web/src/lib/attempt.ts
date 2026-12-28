import type { CaredPerson } from "@seniorease/domain";
import { ApiError } from "./api-client";

export function newAttemptId() {
  return "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (digit) => {
    const random = crypto.getRandomValues(new Uint8Array(1))[0]!;
    return (Number(digit) ^ (random & (15 >> (Number(digit) / 4)))).toString(16);
  });
}

const conflict = (failure: unknown) =>
  failure instanceof ApiError && failure.status === 409
    ? (failure.body as { savedId?: string; savedPerson?: CaredPerson } | undefined)
    : undefined;

export const savedPerson = (failure: unknown) => conflict(failure)?.savedPerson;

export async function createOrReplace<T>(create: () => Promise<T>, replace: (savedId: string) => Promise<T>) {
  try {
    return await create();
  } catch (failure) {
    const savedId = conflict(failure)?.savedId;
    if (!savedId) throw failure;
    return replace(savedId);
  }
}
