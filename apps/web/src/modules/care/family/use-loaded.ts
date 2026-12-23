"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useCaredPerson } from "./family-context";

export function useLoaded<T>(load: (personId: string) => Promise<T>) {
  const { person, explain } = useCaredPerson();
  const { personId } = person;
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);

  const latest = useRef(0);

  const reload = useCallback(async () => {
    const request = ++latest.current;
    setError(null);
    try {
      const next = await load(personId);
      if (request === latest.current) setData(next);
    } catch (cause) {
      if (request === latest.current) setError(explain(cause));
    }
  }, [load, personId, explain]);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { data, setData, error, reload };
}
