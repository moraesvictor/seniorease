"use client";

import type { CareDay, Dose } from "@seniorease/domain";
import { useCallback, useEffect, useRef, useState } from "react";
import { careClient } from "../care-client";
import { useCaredPerson } from "./family-context";
import { describeActor, formatTime, isRecent, previousDate } from "./format";
import { focusMainHeading } from "./ui";

const REFRESH_INTERVAL = 60_000;

export type DoseAction = "confirm" | "undo" | "claim";

export interface DayDose {
  dose: Dose;
  day: CareDay;
}

interface FamilyDays {
  today: CareDay;
  yesterday: CareDay;
  updatedAt: number;
}

const REQUESTS = {
  confirm: careClient.confirmDose,
  undo: careClient.undoDose,
  claim: careClient.claimDose,
};

export function doseKey(dose: Dose) {
  return `${dose.medicationId}|${dose.scheduledFor}`;
}

function withDoses(day: CareDay): DayDose[] {
  return [...day.doses].sort((a, b) => a.time.localeCompare(b.time)).map((dose) => ({ dose, day }));
}

export function useFamilyDay() {
  const { person, myUserId, notify, explain } = useCaredPerson();
  const { personId } = person;
  const [days, setDays] = useState<FamilyDays | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [pendingKey, setPendingKey] = useState<string | null>(null);
  const isActing = useRef(false);
  const revision = useRef(0);

  const refresh = useCallback(async () => {
    const mine = ++revision.current;
    try {
      const today = await careClient.day(personId);
      const yesterday = await careClient.day(personId, previousDate(today.date));
      if (mine !== revision.current) return;
      setDays({ today, yesterday, updatedAt: Date.now() });
      setLoadError(null);
    } catch (cause) {
      if (mine === revision.current) setLoadError(explain(cause));
    }
  }, [personId, explain]);

  useEffect(() => {
    void refresh();
    const refreshWhenVisible = () => {
      if (document.visibilityState === "visible" && !isActing.current) void refresh();
    };
    const interval = setInterval(refreshWhenVisible, REFRESH_INTERVAL);
    window.addEventListener("focus", refreshWhenVisible);
    document.addEventListener("visibilitychange", refreshWhenVisible);
    return () => {
      clearInterval(interval);
      window.removeEventListener("focus", refreshWhenVisible);
      document.removeEventListener("visibilitychange", refreshWhenVisible);
    };
  }, [refresh]);

  async function act(action: DoseAction, { dose, day }: DayDose) {
    if (isActing.current) return;
    isActing.current = true;
    revision.current += 1;
    setPendingKey(doseKey(dose));
    setActionError(null);
    try {
      const updated = await REQUESTS[action](personId, {
        medicationId: dose.medicationId,
        scheduledFor: dose.scheduledFor,
      });
      setDays(
        (current) =>
          current && {
            ...current,
            today: updated.date === current.today.date ? updated : current.today,
            yesterday: updated.date === current.yesterday.date ? updated : current.yesterday,
          },
      );
      const result = updated.doses.find((candidate) => doseKey(candidate) === doseKey(dose));
      notify(describeResult(action, dose, result, day));
      focusMainHeading({ preventScroll: true });
    } catch (cause) {
      setActionError(explain(cause));
    } finally {
      isActing.current = false;
      setPendingKey(null);
    }
  }

  function describeResult(action: DoseAction, dose: Dose, result: Dose | undefined, day: CareDay) {
    const label = `${dose.name}, ${formatTime(dose.time)}`;
    if (action === "undo") return `Confirmação desfeita: ${label}.`;
    const actor = action === "confirm" ? result?.confirmedBy : result?.claimedBy;
    if (actor && actor.userId !== myUserId) {
      const who = describeActor(actor, myUserId, day.date, day.timeZone);
      return action === "confirm" ? `Já estava confirmado por ${who}.` : `Outra pessoa já vai ver isso: ${who}.`;
    }
    return action === "confirm" ? `Confirmado: ${label}.` : `Você vai ver isso: ${label}.`;
  }

  const today = days ? withDoses(days.today) : [];
  const yesterday = days ? withDoses(days.yesterday) : [];
  const attention = [...yesterday.filter(({ dose }) => isRecent(dose.scheduledFor)), ...today]
    .filter(({ dose }) => dose.status === "unconfirmed" || (dose.status === "now" && dose.snooze))
    .sort((a, b) => Number(Boolean(b.dose.snooze)) - Number(Boolean(a.dose.snooze)));

  return { days, today, yesterday, attention, loadError, actionError, pendingKey, refresh, act };
}
