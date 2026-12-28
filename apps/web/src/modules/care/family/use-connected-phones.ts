"use client";

import type { PairedDevice } from "@seniorease/domain";
import { useEffect, useState } from "react";
import { careClient } from "../care-client";
import { useCaredPerson } from "./family-context";

const CHECK_INTERVAL = 60_000;

export function useConnectedPhones(): PairedDevice[] | null {
  const { person, canEdit } = useCaredPerson();
  const { personId } = person;
  const [phones, setPhones] = useState<PairedDevice[] | null>(null);

  useEffect(() => {
    if (!canEdit) return;
    let latest = 0;

    async function check() {
      if (document.visibilityState !== "visible") return;
      const request = ++latest;
      const current = await careClient.devices(personId).catch(() => null);
      if (current && request === latest) setPhones(current);
    }

    const checkNow = () => void check();
    checkNow();
    const interval = setInterval(checkNow, CHECK_INTERVAL);
    window.addEventListener("focus", checkNow);
    document.addEventListener("visibilitychange", checkNow);
    return () => {
      latest = -1;
      clearInterval(interval);
      window.removeEventListener("focus", checkNow);
      document.removeEventListener("visibilitychange", checkNow);
    };
  }, [personId, canEdit]);

  return canEdit ? phones : null;
}
