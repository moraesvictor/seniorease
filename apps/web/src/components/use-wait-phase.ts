"use client";

import { useEffect, useState } from "react";

export const QUIET_MS = 300;
export const SLOW_MS = 5_000;

export type WaitPhase = "quiet" | "visible" | "slow";

let openSince: number | null = null;

function phaseAfter(elapsed: number): WaitPhase {
  if (elapsed >= SLOW_MS) return "slow";
  return elapsed >= QUIET_MS ? "visible" : "quiet";
}

export function useWaitPhase() {
  const [since] = useState(() => openSince ?? Date.now());
  const [phase, setPhase] = useState(() => phaseAfter(Date.now() - since));

  useEffect(() => {
    openSince = since;
    const elapsed = Date.now() - since;
    const timers = [QUIET_MS, SLOW_MS]
      .filter((limit) => limit > elapsed)
      .map((limit) => setTimeout(() => setPhase(phaseAfter(limit)), limit - elapsed));
    return () => {
      timers.forEach(clearTimeout);
      openSince = null;
    };
  }, [since]);

  return phase;
}
