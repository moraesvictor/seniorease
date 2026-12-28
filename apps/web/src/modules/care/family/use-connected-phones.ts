"use client";

import type { PairedDevice } from "@seniorease/domain";
import { useCallback, useEffect, useRef, useState } from "react";
import { careClient } from "../care-client";
import { useCaredPerson } from "./family-context";

const CHECK_INTERVAL = 60_000;

export function useConnectedPhones() {
  const { person, canEdit, explain } = useCaredPerson();
  const { personId } = person;
  const [phones, setPhones] = useState<PairedDevice[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const latest = useRef(0);

  const show = useCallback((current: PairedDevice[]) => {
    latest.current += 1;
    setPhones(current);
    setError(null);
  }, []);

  const refresh = useCallback(async () => {
    const request = ++latest.current;
    try {
      const current = await careClient.devices(personId);
      if (request === latest.current) show(current);
    } catch (cause) {
      if (request === latest.current) setError(explain(cause));
    }
  }, [personId, explain, show]);

  useEffect(() => {
    if (!canEdit) return;
    const refreshWhenVisible = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    refreshWhenVisible();
    const interval = setInterval(refreshWhenVisible, CHECK_INTERVAL);
    window.addEventListener("focus", refreshWhenVisible);
    document.addEventListener("visibilitychange", refreshWhenVisible);
    return () => {
      latest.current += 1;
      clearInterval(interval);
      window.removeEventListener("focus", refreshWhenVisible);
      document.removeEventListener("visibilitychange", refreshWhenVisible);
    };
  }, [canEdit, refresh]);

  return { phones: canEdit ? phones : null, error: canEdit && !phones ? error : null, show, refresh };
}
