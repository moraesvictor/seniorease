"use client";

import type { CaredPerson, CareOverview } from "@seniorease/domain";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useAccessibility } from "@/accessibility/use-accessibility";
import { FeedbackBanner } from "@/components/feedback-banner";
import { ApiError } from "@/lib/api-client";
import { careClient } from "../care-client";
import { chooseFamilyPerson, readChosenPerson } from "../session";
import { errorMessage } from "./format";

export interface DeletedPerson {
  name: string;
  byMe: boolean;
}

interface FamilyContextValue {
  overview: CareOverview | null;
  error: string | null;
  person: CaredPerson | null;
  selectPerson: (personId: string) => void;
  reload: () => Promise<CareOverview | null>;
  applyOverview: (overview: CareOverview) => void;
  deletedPerson: DeletedPerson | null;
  setDeletedPerson: (person: DeletedPerson | null) => void;
  notify: (message: string) => void;
  explain: (error: unknown) => string;
}

const FamilyContext = createContext<FamilyContextValue | null>(null);

export function FamilyProvider({ children }: { children: ReactNode }) {
  const { settings } = useAccessibility();
  const [overview, setOverview] = useState<CareOverview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [personId, setPersonId] = useState<string | null>(null);
  const [deletedPerson, setDeletedPerson] = useState<DeletedPerson | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const reload = useCallback(async () => {
    try {
      const next = await careClient.overview();
      setOverview(next);
      setError(null);
      return next;
    } catch (cause) {
      setError(errorMessage(cause));
      return null;
    }
  }, []);

  useEffect(() => {
    if (!window.localStorage.getItem("seniorease:token")) return;
    setPersonId(readChosenPerson());
    void reload();
  }, [reload]);

  const selectPerson = useCallback((next: string) => {
    chooseFamilyPerson(next);
    setPersonId(next);
  }, []);

  const explain = useCallback(
    (cause: unknown) => {
      if (cause instanceof ApiError && (cause.status === 403 || cause.status === 404)) void reload();
      return errorMessage(cause);
    },
    [reload],
  );

  const dismiss = useCallback(() => setMessage(null), []);
  const people = overview?.caringFor;
  const person = people?.find((candidate) => candidate.personId === personId) ?? people?.[0] ?? null;

  const value = useMemo(
    () => ({
      overview,
      error,
      person,
      deletedPerson,
      setDeletedPerson,
      selectPerson,
      reload,
      applyOverview: setOverview,
      notify: setMessage,
      explain,
    }),
    [overview, error, person, deletedPerson, selectPerson, reload, explain],
  );

  return (
    <FamilyContext.Provider value={value}>
      {children}
      {message && <FeedbackBanner message={message} reinforced={settings.reinforcedFeedback} onDismiss={dismiss} />}
    </FamilyContext.Provider>
  );
}

export function useFamily() {
  const context = useContext(FamilyContext);
  if (!context) throw new Error("useFamily precisa ser usado dentro de <FamilyProvider>.");
  return context;
}

export function useCaredPerson() {
  const { overview, person, ...actions } = useFamily();
  if (!overview || !person) throw new Error("Nenhuma pessoa escolhida.");
  return { ...actions, person, myUserId: overview.personId, canEdit: person.role === "responsible" };
}
