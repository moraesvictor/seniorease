"use client";

import type { CareDay, Dose } from "@seniorease/domain";
import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError } from "@/lib/api-client";
import { announceDay, onAppMessage } from "@/modules/app-bridge/app-bridge";
import { careClient } from "./care-client";
import { errorText } from "./care-text";
import { singleLoad } from "./single-load";
import { checkDay, isDone, isSameDose } from "./dose-outcome";

type DoseAction = "confirm" | "undo" | "snooze";
type DoseResult = "saved" | "outdated" | "failed";

const ACTIONS = {
  confirm: { send: careClient.confirmDose, failed: "Não foi possível confirmar agora. Tente de novo." },
  undo: { send: careClient.undoDose, failed: "Não foi possível desfazer agora. Tente de novo." },
  snooze: { send: careClient.snoozeDose, failed: "Não foi possível avisar a sua rede agora. Tente de novo." },
};

const isPending = (dose: Dose) => dose.status === "now" || dose.status === "unconfirmed";

export const allDoses = ({ doses, fromYesterday = [] }: CareDay) =>
  [...fromYesterday, ...doses].sort((a, b) => a.scheduledFor.localeCompare(b.scheduledFor));

export function splitDoses(day: CareDay) {
  const doses = allDoses(day);
  return {
    pending: doses.filter(isPending),
    later: doses.filter((dose) => dose.status === "later"),
    confirmed: doses.filter((dose) => dose.status === "confirmed"),
  };
}

export function useToday(personId: string | undefined, onUnauthorized: () => Promise<void>) {
  const [day, setDay] = useState<CareDay | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [saving, setSaving] = useState<{ action: DoseAction; dose: Dose } | null>(null);
  const [loads] = useState(singleLoad);
  const busy = useRef(false);

  const load = useCallback(async () => {
    if (!personId || busy.current) return;
    await loads.run(async (isCurrent) => {
      try {
        const nextDay = await careClient.day(personId);
        if (!isCurrent()) return;
        setDay(nextDay);
        setLoadError(null);
      } catch (failure) {
        if (!isCurrent()) return;
        if (failure instanceof ApiError && failure.status === 401) await onUnauthorized();
        setLoadError(errorText(failure, "Não foi possível carregar o seu dia. Tente de novo."));
      }
    });
  }, [loads, personId, onUnauthorized]);

  useEffect(() => {
    void load();
    return loads.cancel;
  }, [loads, load]);

  useEffect(() => {
    if (day) announceDay(day);
  }, [day]);

  useEffect(
    () =>
      onAppMessage("doses-changed", () => {
        loads.cancel();
        void load();
      }),
    [loads, load],
  );

  async function change(action: DoseAction, dose: Dose): Promise<DoseResult> {
    if (!personId || busy.current) return "failed";
    busy.current = true;
    loads.cancel();
    setSaving({ action, dose });
    setActionError(null);
    try {
      setDay(await ACTIONS[action].send(personId, { medicationId: dose.medicationId, scheduledFor: dose.scheduledFor }));
      return "saved";
    } catch (failure) {
      if (failure instanceof ApiError && failure.status === 401) {
        await onUnauthorized();
      } else {
        const updated = await checkDay(personId);
        if (updated) {
          const after = allDoses(updated).find((candidate) => isSameDose(candidate, dose));
          setDay(updated);
          setLoadError(null);
          if (isDone(action, dose, after)) return "saved";
          if (action === "snooze" && after?.status === "confirmed") return "outdated";
        }
      }
      setActionError(errorText(failure, ACTIONS[action].failed));
      return "failed";
    } finally {
      busy.current = false;
      setSaving(null);
    }
  }

  return {
    day,
    loadError,
    actionError,
    saving,
    load,
    cancelLoad: loads.cancel,
    confirm: (dose: Dose) => change("confirm", dose),
    undo: (dose: Dose) => change("undo", dose),
    snooze: (dose: Dose) => change("snooze", dose),
  };
}
