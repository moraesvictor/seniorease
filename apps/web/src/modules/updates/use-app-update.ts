"use client";

import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { canReloadAlone, reload } from "./reload";
import { APP_VERSION, publishedVersion } from "./version";
import { hasWorkInProgress } from "./work-in-progress";

const MINUTE = 60_000;
const CHECK_EVERY = 60 * MINUTE;

export function useAppUpdate() {
  const pathname = usePathname();
  const [isAvailable, setIsAvailable] = useState(false);
  const wasEdited = useRef(false);
  const lastTouch = useRef(0);
  const lastCheck = useRef(0);
  const isChecking = useRef(false);
  const lastPath = useRef(pathname);

  const check = useCallback(async (quietSince: number) => {
    if (isChecking.current || document.visibilityState !== "visible") return;
    isChecking.current = true;
    lastCheck.current = Date.now();
    const published = await publishedVersion();
    isChecking.current = false;
    if (published === null) return;
    const isNew = published !== APP_VERSION;
    const isSafe = lastTouch.current < quietSince && !hasWorkInProgress(wasEdited.current);
    if (isNew && isSafe && canReloadAlone("new-version")) reload("new-version");
    else setIsAvailable(isNew);
  }, []);

  useEffect(() => {
    lastCheck.current = Date.now();

    function handleTouch(event: Event) {
      lastTouch.current = Date.now();
      if (event.target instanceof Element && event.target.closest("main")) wasEdited.current = true;
    }
    function handleReturn() {
      if (document.visibilityState === "visible") void check(Date.now());
    }
    const events = ["pointerdown", "keydown", "input"];
    events.forEach((name) => document.addEventListener(name, handleTouch, true));
    document.addEventListener("visibilitychange", handleReturn);
    return () => {
      events.forEach((name) => document.removeEventListener(name, handleTouch, true));
      document.removeEventListener("visibilitychange", handleReturn);
    };
  }, [check]);

  useEffect(() => {
    if (lastPath.current === pathname) return;
    lastPath.current = pathname;
    wasEdited.current = false;
    if (isAvailable || Date.now() - lastCheck.current >= MINUTE) void check(Date.now());
  }, [pathname, isAvailable, check]);

  useEffect(() => {
    const interval = setInterval(() => {
      const canFinish = isAvailable && canReloadAlone("new-version") && !hasWorkInProgress(wasEdited.current);
      if (canFinish || Date.now() - lastCheck.current >= CHECK_EVERY) void check(Date.now() - MINUTE);
    }, MINUTE);
    return () => clearInterval(interval);
  }, [isAvailable, check]);

  const updateNow = useCallback(() => {
    if (hasWorkInProgress(wasEdited.current)) return false;
    reload("new-version");
    return true;
  }, []);

  return { isAvailable, updateNow };
}
