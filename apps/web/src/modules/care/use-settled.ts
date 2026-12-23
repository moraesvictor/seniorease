"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";

const SETTLE_MS = 1_000;

export function useSettled(layout: string | null) {
  const previous = useRef(layout);
  const [isSettled, setIsSettled] = useState(true);

  useLayoutEffect(() => {
    if (previous.current === layout) return;
    const isFirst = previous.current === null;
    previous.current = layout;
    if (!isFirst) setIsSettled(false);
  }, [layout]);

  useEffect(() => {
    if (isSettled) return;
    const timeout = setTimeout(() => setIsSettled(true), SETTLE_MS);
    return () => clearTimeout(timeout);
  }, [isSettled, layout]);

  return isSettled;
}
