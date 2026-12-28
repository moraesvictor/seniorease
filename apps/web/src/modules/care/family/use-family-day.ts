"use client";

import type { CareDay, Dose } from "@seniorease/domain";
import { useCallback, useEffect, useRef, useState } from "react";
import { careClient } from "../care-client";
import { singleLoad } from "../single-load";
import { checkDay, isDone, isSameDose } from "../dose-outcome";
import { useCaredPerson } from "./family-context";
import { describeActor, isRecent, previousDate, spokenTime } from "./format";
import { focusMainHeading } from "./ui";

const REFRESH_INTERVAL = 60_000;

export type DoseAction = "confirm" | "undo" | "claim";

export interface DayDose {
  dose: Dose;
  day: CareDay;
  isYesterday: boolean;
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

export function withDoses(day: CareDay, isYesterday = false): DayDose[] {
  return [...day.doses].sort((a, b) => a.time.localeCompare(b.time)).map((dose) => ({ dose, day, isYesterday }));
}

export function useFamilyDay() {
  const { person, myUserId, notify, explain } = useCaredPerson();
  const { personId } = person;
  const [days, setDays] = useState<FamilyDays | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [pendingKey, setPendingKey] = useState<string | null>(null);
  const isActing = useRef(false);
  const [loads] = useState(singleLoad);

  const refresh = useCallback(
    () =>
      loads.run(async (isCurrent) => {
        try {
          const today = await careClient.day(personId);
          const yesterday = await careClient.day(personId, previousDate(today.date));
          if (!isCurrent()) return;
          setDays({ today, yesterday, updatedAt: Date.now() });
          setLoadError(null);
        } catch (cause) {
          if (isCurrent()) setLoadError(explain(cause));
        }
      }),
    [loads, personId, explain],
  );

  useEffect(() => {
    void refresh();
    const refreshWhenVisible = () => {
      if (document.visibilityState === "visible" && !isActing.current) void refresh();
    };
    const interval = setInterval(refreshWhenVisible, REFRESH_INTERVAL);
    window.addEventListener("focus", refreshWhenVisible);
    document.addEventListener("visibilitychange", refreshWhenVisible);
    return () => {
      loads.cancel();
      clearInterval(interval);
      window.removeEventListener("focus", refreshWhenVisible);
      document.removeEventListener("visibilitychange", refreshWhenVisible);
    };
  }, [loads, refresh]);

  function show(updated: CareDay) {
    setDays(
      (current) =>
        current && {
          ...current,
          today: updated.date === current.today.date ? updated : current.today,
          yesterday: updated.date === current.yesterday.date ? updated : current.yesterday,
        },
    );
  }

  function finish(action: DoseAction, item: DayDose, updated: CareDay) {
    notify(describeResult(action, item, updated.doses.find((candidate) => isSameDose(candidate, item.dose))));
    focusMainHeading({ preventScroll: true });
  }

  async function act(action: DoseAction, item: DayDose) {
    const { dose, day } = item;
    if (isActing.current) return;
    isActing.current = true;
    loads.cancel();
    setPendingKey(doseKey(dose));
    setActionError(null);
    try {
      const updated = await REQUESTS[action](personId, {
        medicationId: dose.medicationId,
        scheduledFor: dose.scheduledFor,
      });
      show(updated);
      finish(action, item, updated);
    } catch (cause) {
      const updated = await checkDay(personId, day.date);
      if (updated) show(updated);
      if (updated && isDone(action, dose, updated.doses.find((candidate) => isSameDose(candidate, dose)))) {
        finish(action, item, updated);
      } else {
        setActionError(explain(cause));
      }
    } finally {
      isActing.current = false;
      setPendingKey(null);
    }
  }

  function describeResult(action: DoseAction, { dose, day, isYesterday }: DayDose, result: Dose | undefined) {
    const label = `${dose.name}, ${spokenTime(dose, isYesterday)}`;
    if (action === "undo") return `Confirmação desfeita: ${label}.`;
    const actor = action === "confirm" ? result?.confirmedBy : result?.claimedBy;
    if (actor && actor.userId !== myUserId) {
      const who = describeActor(actor, myUserId, day.date, dose.timeZone);
      return action === "confirm" ? `Já estava confirmado por ${who}.` : `Outra pessoa já vai ver isso: ${who}.`;
    }
    return action === "confirm" ? `Confirmado: ${label}.` : `Você vai ver isso: ${label}.`;
  }

  const today = days ? withDoses(days.today) : [];
  const yesterday = days ? withDoses(days.yesterday, true) : [];
  const attention = [...yesterday.filter(({ dose }) => isRecent(dose.scheduledFor)), ...today]
    .filter(({ dose }) => dose.status === "unconfirmed" || (dose.status === "now" && dose.snooze))
    .sort((a, b) => Number(Boolean(b.dose.snooze)) - Number(Boolean(a.dose.snooze)));

  return { days, today, yesterday, attention, loadError, actionError, pendingKey, refresh, act };
}
