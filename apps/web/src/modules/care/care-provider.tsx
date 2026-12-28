"use client";

import type { CareOverview } from "@seniorease/domain";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ApiError, UNAUTHORIZED_EVENT } from "@/lib/api-client";
import { watchAlarmStatus } from "@/modules/app-bridge/alarm-status";
import { announceSession } from "@/modules/app-bridge/app-bridge";
import { careClient } from "./care-client";
import { errorText } from "./care-text";
import { singleLoad } from "./single-load";
import {
  dropToken,
  endSession,
  expireSession,
  isCurrentToken,
  readAccess,
  readToken,
  rememberAccess,
  type Access,
} from "./session";

export interface CareContextValue {
  overview: CareOverview | null;
  access: Access | null;
  isUnlinked: boolean;
  error: string | null;
  refresh: () => Promise<void>;
}

export const CareContext = createContext<CareContextValue | null>(null);

export function useCare() {
  const value = useContext(CareContext);
  if (!value) throw new Error("useCare precisa do CareProvider.");
  return value;
}

export function CareProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [overview, setOverview] = useState<CareOverview | null>(null);
  const [access, setAccess] = useState<Access | null>(null);
  const [isUnlinked, setIsUnlinked] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loads] = useState(singleLoad);
  const isLeaving = useRef(false);

  const leave = useCallback((hasExpired: boolean) => {
    if (isLeaving.current) return;
    if (readAccess() === "device") {
      dropToken();
      setAccess("device");
      setOverview(null);
      setIsUnlinked(true);
      return;
    }
    isLeaving.current = true;
    if (hasExpired) expireSession(`${window.location.pathname}${window.location.search}`);
    else endSession();
    router.replace("/login");
  }, [router]);

  const refresh = useCallback(async () => {
    const token = readToken();
    if (token === null) {
      leave(false);
      return;
    }
    await loads.run(async () => {
      try {
        const next = await careClient.overview();
        rememberAccess(next.access);
        setAccess(next.access);
        setOverview(next);
        setError(null);
        if (isCurrentToken(token)) announceSession(next, token);
      } catch (failure) {
        if (failure instanceof ApiError && failure.status === 401) {
          leave(true);
          return;
        }
        setError(errorText(failure, "Não foi possível carregar agora. Tente de novo."));
      }
    });
  }, [loads, leave]);

  useEffect(() => watchAlarmStatus(() => undefined), []);

  useEffect(() => {
    setAccess(readAccess());
  }, []);

  useEffect(() => {
    function handleUnauthorized(event: Event) {
      if (isCurrentToken((event as CustomEvent<string | null>).detail)) leave(true);
    }
    window.addEventListener(UNAUTHORIZED_EVENT, handleUnauthorized);
    return () => window.removeEventListener(UNAUTHORIZED_EVENT, handleUnauthorized);
  }, [leave]);

  useEffect(() => {
    void refresh();
  }, [refresh, pathname]);

  const value = useMemo(
    () => ({ overview, access, isUnlinked, error, refresh }),
    [overview, access, isUnlinked, error, refresh],
  );

  return <CareContext.Provider value={value}>{children}</CareContext.Provider>;
}
