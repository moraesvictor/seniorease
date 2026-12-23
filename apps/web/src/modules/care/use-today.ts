"use client";

import type { CareDay, Dose, DoseKey } from "@seniorease/domain";
import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError } from "@/lib/api-client";
import { careClient } from "./care-client";
import { errorText } from "./care-text";

export const isSameDose = (a: DoseKey, b: DoseKey) =>
  a.medicationId === b.medicationId && a.scheduledFor === b.scheduledFor;

type DoseAction = "confirm" | "undo" | "snooze";
type DoseResult = "saved" | "outdated" | "failed";

const ACTIONS = {
  confirm: { send: careClient.confirmDose, failed: "Não foi possível confirmar agora. Tente de novo." },
  undo: { send: careClient.undoDose, failed: "Não foi possível desfazer agora. Tente de novo." },
  snooze: { send: careClient.snoozeDose, failed: "Não foi possível avisar a sua rede agora. Tente de novo." },
};

export function splitDoses(doses: Dose[]) {
  const ordered = [...doses].sort((a, b) => a.scheduledFor.localeCompare(b.scheduledFor));
  const current =
    ordered.find((dose) => dose.status === "now") ?? ordered.find((dose) => dose.status === "unconfirmed") ?? null;
  return {
    current,
    waiting: ordered.filter((dose) => dose !== current && (dose.status === "now" || dose.status === "unconfirmed")),
    later: ordered.filter((dose) => dose.status === "later"),
    confirmed: ordered.filter((dose) => dose.status === "confirmed"),
  };
}

export function useToday(personId: string | undefined, onUnauthorized: () => Promise<void>) {
  const [day, setDay] = useState<CareDay | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [saving, setSaving] = useState<DoseAction | null>(null);
  const latest = useRef(0);
  const busy = useRef(false);

  const load = useCallback(async () => {
    if (!personId || busy.current) return;
    const request = ++latest.current;
    try {
      const nextDay = await careClient.day(personId);
      if (request !== latest.current) return;
      setDay(nextDay);
      setLoadError(null);
    } catch (failure) {
      if (request !== latest.current) return;
      if (failure instanceof ApiError && failure.status === 401) await onUnauthorized();
      setLoadError(errorText(failure, "Não foi possível carregar o seu dia. Tente de novo."));
    }
  }, [personId, onUnauthorized]);

  useEffect(() => {
    void load();
    return () => {
      latest.current += 1;
    };
  }, [load]);

  async function change(action: DoseAction, dose: DoseKey): Promise<DoseResult> {
    if (!personId || busy.current) return "failed";
    busy.current = true;
    latest.current += 1;
    setSaving(action);
    setActionError(null);
    try {
      setDay(await ACTIONS[action].send(personId, { medicationId: dose.medicationId, scheduledFor: dose.scheduledFor }));
      return "saved";
    } catch (failure) {
      if (failure instanceof ApiError && failure.status === 409) {
        const updated = await careClient.day(personId).catch(() => null);
        if (updated) {
          setDay(updated);
          return "outdated";
        }
      }
      if (failure instanceof ApiError && failure.status === 401) await onUnauthorized();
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
    confirm: (dose: DoseKey) => change("confirm", dose),
    undo: (dose: DoseKey) => change("undo", dose),
    snooze: (dose: DoseKey) => change("snooze", dose),
  };
}
