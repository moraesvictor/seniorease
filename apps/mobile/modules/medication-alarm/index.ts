import { requireNativeModule, type NativeModule } from "expo";

export type AlarmProblem = "exact" | "notifications" | "fullScreen" | "battery" | "volume";

export interface StoredDose {
  medicationId: string;
  scheduledFor: number;
  time: string;
  name: string;
  instructions: string;
  confirmed: boolean;
}

export interface AlarmState {
  connected: boolean;
  personName: string;
  syncedAt: number;
  waitingToSend: number;
  doses: StoredDose[];
}

export interface Readiness {
  problems: AlarmProblem[];
  manufacturer: string;
}

type Events = {
  onChanged: () => void;
  onDelivered: () => void;
  onOnline: () => void;
  onMedicinesRequested: () => void;
};

declare class MedicationAlarmModule extends NativeModule<Events> {
  connect(apiUrl: string, token: string, personId: string): void;
  disconnect(): void;
  sync(): void;
  confirm(medicationId: string, scheduledFor: number): void;
  takeMedicinesRequest(): boolean;
  test(delay: number): void;
  getState(): AlarmState;
  getReadiness(): Readiness;
  openSettings(screen: AlarmProblem | "startup"): void;
  prepareWebView(viewTag: number, script: string, origin: string): Promise<boolean>;
}

export default requireNativeModule<MedicationAlarmModule>("MedicationAlarm");
