"use client";

import type { CareOverview } from "@seniorease/domain";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ApiError } from "@/lib/api-client";
import { careClient } from "./care-client";
import { errorText } from "./care-text";
import { dropToken, endSession, hasToken, readAccess, rememberAccess, type Access } from "./session";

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
  const latest = useRef(0);

  const leave = useCallback(() => {
    if (readAccess() === "device") {
      dropToken();
      setAccess("device");
      setOverview(null);
      setIsUnlinked(true);
      return;
    }
    endSession();
    router.replace("/login");
  }, [router]);

  const refresh = useCallback(async () => {
    if (!hasToken()) {
      leave();
      return;
    }
    const request = ++latest.current;
    try {
      const next = await careClient.overview();
      if (request !== latest.current) return;
      rememberAccess(next.access);
      setAccess(next.access);
      setOverview(next);
      setError(null);
    } catch (failure) {
      if (request !== latest.current) return;
      if (failure instanceof ApiError && failure.status === 401) {
        leave();
        return;
      }
      setError(errorText(failure, "Não foi possível carregar agora. Tente de novo."));
    }
  }, [leave]);

  useEffect(() => {
    setAccess(readAccess());
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh, pathname]);

  const value = useMemo(
    () => ({ overview, access, isUnlinked, error, refresh }),
    [overview, access, isUnlinked, error, refresh],
  );

  return <CareContext.Provider value={value}>{children}</CareContext.Provider>;
}
