import { requireNativeModule } from "expo";

export type AlarmStatus = {
  phase: "idle" | "scheduled" | "ringing" | "confirmed" | "unanswered";
  triggerAt: number;
  round: number;
  canScheduleExact: boolean;
  canUseFullScreen: boolean;
  notificationsEnabled: boolean;
  batteryUnrestricted: boolean;
  alarmVolume: number;
  alarmVolumeMax: number;
  device: string;
  log: string[];
};

export type AlarmSettingsScreen = "exact" | "fullScreen" | "notifications" | "battery" | "sound";

type MedicationAlarm = {
  schedule(label: string, triggerAt: number): void;
  cancel(): void;
  confirm(): void;
  getStatus(): AlarmStatus;
  clearLog(): void;
  openSettings(screen: AlarmSettingsScreen): void;
};

export default requireNativeModule<MedicationAlarm>("MedicationAlarm");
