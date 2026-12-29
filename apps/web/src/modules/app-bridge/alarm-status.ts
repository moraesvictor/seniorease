import { useSyncExternalStore } from "react";
import { onAppMessage } from "./app-bridge";

export interface AlarmStatus {
  isReady: boolean;
  missing: string[];
}

const PROBLEMS = {
  exact: "Deixar o alarme tocar na hora certa.",
  notifications: "Permitir os avisos do SeniorEase.",
  fullScreen: "Deixar o alarme aparecer com a tela bloqueada.",
  battery: "Deixar o SeniorEase funcionar com o celular parado.",
  volume: "Aumentar o volume do alarme.",
};

let status: AlarmStatus | null = null;

export function watchAlarmStatus(onChange: () => void) {
  return onAppMessage("alarm-status", ({ ready, problems }) => {
    const found: unknown[] = Array.isArray(problems) ? problems : [];
    const next = {
      isReady: ready === true && found.length === 0,
      missing: Object.entries(PROBLEMS).flatMap(([problem, text]) => (found.includes(problem) ? [text] : [])),
    };
    if (JSON.stringify(next) !== JSON.stringify(status)) status = next;
    onChange();
  });
}

export const useAlarmStatus = () =>
  useSyncExternalStore(
    watchAlarmStatus,
    () => status,
    () => null,
  );

export const useAlarmProblem = () => useAlarmStatus()?.isReady === false;
