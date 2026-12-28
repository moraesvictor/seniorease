"use client";

import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { canReloadAlone, reload } from "./reload";
import { watchForms } from "./forms";
import { APP_VERSION, apiAnswers, publishedVersion } from "./version";
import { hasFreshNotice, hasWorkInProgress } from "./work-in-progress";

const MINUTE = 60_000;
const CHECK_EVERY = 60 * MINUTE;

export function useAppUpdate() {
  const pathname = usePathname();
  const [isAvailable, setIsAvailable] = useState(false);
  const isWaitingApi = useRef(false);
  const lastTouch = useRef(0);
  const lastCheck = useRef(0);
  const isChecking = useRef(false);
  const lastPath = useRef(pathname);

  const check = useCallback(async (quietSince: number) => {
    if (isChecking.current || document.visibilityState !== "visible") return;
    isChecking.current = true;
    lastCheck.current = Date.now();
    const canReload = () =>
      lastTouch.current < quietSince && !hasWorkInProgress() && !hasFreshNotice() && canReloadAlone("new-version");
    const published = await publishedVersion();
    const isNew = published !== null && published !== APP_VERSION;
    const isReady = isNew && canReload();
    isWaitingApi.current = isReady && !(await apiAnswers());
    isChecking.current = false;
    if (published === null || isWaitingApi.current) return;
    if (isReady && canReload()) reload("new-version");
    else setIsAvailable(isNew);
  }, []);

  useEffect(watchForms, []);

  useEffect(() => {
    lastCheck.current = Date.now();

    function handleTouch() {
      lastTouch.current = Date.now();
    }
    function handleReturn() {
      if (document.visibilityState === "visible") void check(Date.now());
    }
    const events = ["pointerdown", "keydown", "input", "click"];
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
    if (isAvailable || Date.now() - lastCheck.current >= MINUTE) void check(Date.now());
  }, [pathname, isAvailable, check]);

  useEffect(() => {
    const interval = setInterval(() => {
      const canFinish = (isAvailable || isWaitingApi.current) && canReloadAlone("new-version") && !hasWorkInProgress();
      if (canFinish || Date.now() - lastCheck.current >= CHECK_EVERY) void check(Date.now() - MINUTE);
    }, MINUTE);
    return () => clearInterval(interval);
  }, [isAvailable, check]);

  const updateNow = useCallback(() => {
    if (hasWorkInProgress()) return false;
    reload("new-version");
    return true;
  }, []);

  return { isAvailable, updateNow };
}
