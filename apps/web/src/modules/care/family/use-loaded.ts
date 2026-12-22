"use client";

import { useCallback, useEffect, useState } from "react";
import { useCaredPerson } from "./family-context";

export function useLoaded<T>(load: (personId: string) => Promise<T>) {
  const { person, explain } = useCaredPerson();
  const { personId } = person;
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setError(null);
    try {
      setData(await load(personId));
    } catch (cause) {
      setError(explain(cause));
    }
  }, [load, personId, explain]);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { data, setData, error, reload };
}
