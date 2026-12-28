import { useCallback, useEffect, useState } from "react";
import { AppState } from "react-native";
import MedicationAlarm from "../modules/medication-alarm";

export function useAlarms() {
  const [alarms, setAlarms] = useState(() => MedicationAlarm.getState());
  const [readiness, setReadiness] = useState(() => MedicationAlarm.getReadiness());

  const check = useCallback(() => {
    const next = MedicationAlarm.getReadiness();
    setReadiness((current) => (current.problems.join() === next.problems.join() ? current : next));
  }, []);

  useEffect(() => {
    const changed = MedicationAlarm.addListener("onChanged", () => setAlarms(MedicationAlarm.getState()));
    const focus = AppState.addEventListener("focus", check);
    const active = AppState.addEventListener("change", (state) => state === "active" && check());
    return () => {
      changed.remove();
      focus.remove();
      active.remove();
    };
  }, [check]);

  return { alarms, readiness, check };
}
