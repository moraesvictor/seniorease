import { WAKE_TIMEOUT_MS } from "@/lib/api-client";

const ABANDONED_MS = 2 * WAKE_TIMEOUT_MS;

export function singleLoad() {
  let current: Promise<void> | null = null;
  let startedAt = 0;

  function cancel() {
    current = null;
  }

  function run(task: (isCurrent: () => boolean) => Promise<void>): Promise<void> {
    if (current && Date.now() - startedAt < ABANDONED_MS) return current;
    startedAt = Date.now();
    const mine: Promise<void> = task(() => current === mine).finally(() => {
      if (current === mine) current = null;
    });
    current = mine;
    return mine;
  }

  return { run, cancel };
}
