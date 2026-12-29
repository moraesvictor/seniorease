export const CARE_ROLES = ["responsible", "supporter"] as const;
export type CareRole = (typeof CARE_ROLES)[number];

export interface CareMember {
  id: string;
  userId: string;
  name: string;
  relationship: string;
  role: CareRole;
  position: number;
  delayMinutes: number;
}

export interface CaredPerson {
  personId: string;
  name: string;
  relationship: string;
  role: CareRole;
  timeZone: string;
}

export interface CareOverview {
  personId: string;
  name: string;
  access: "account" | "device";
  managed: boolean;
  network: CareMember[];
  caringFor: CaredPerson[];
}

export interface CreateCaredPersonInput {
  name: string;
  relationship: string;
  consentConfirmed: true;
  timeZone?: string;
}

export interface CreateInviteInput {
  personId: string;
  role: CareRole;
  relationship: string;
}

export interface CreatedCode {
  code: string;
  expiresAt: string;
}

export interface InvitePreview {
  inviterName: string;
  personName: string;
  role: CareRole;
  relationship: string;
}

export interface PairedDevice {
  id: string;
  label: string;
  pairedAt: string;
  lastSeenAt: string | null;
}

export interface PairingPreview {
  personName: string;
}

export interface PairDeviceResult {
  accessToken: string;
  personId: string;
  personName: string;
}

export interface MedicationInput {
  name: string;
  instructions: string;
  times: string[];
  weekdays: number[];
}

export interface Medication extends MedicationInput {
  id: string;
  personId: string;
}

export type DoseStatus = "later" | "now" | "unconfirmed" | "confirmed";

export interface DoseActor {
  userId: string;
  name: string;
  at: string;
}

export interface DoseSnooze {
  count: number;
  lastAt: string;
  until: string;
}

export interface DoseKey {
  medicationId: string;
  scheduledFor: string;
}

export interface Dose extends DoseKey {
  name: string;
  instructions: string;
  time: string;
  timeZone: string;
  status: DoseStatus;
  confirmedBy: DoseActor | null;
  claimedBy: DoseActor | null;
  snooze: DoseSnooze | null;
}

export interface CareDay {
  personId: string;
  date: string;
  timeZone: string;
  doses: Dose[];
  fromYesterday?: Dose[];
}

export interface CareAlarm extends DoseKey {
  time: string;
  name: string;
  instructions: string;
  confirmed: boolean;
  snoozedUntil: string | null;
}

export interface CareAlarms {
  personId: string;
  personName: string;
  timeZone: string;
  generatedAt: string;
  until: string;
  alarms: CareAlarm[];
}

export const CARE_EVENT_TYPES = [
  "dose_confirmed",
  "dose_confirmation_late",
  "dose_undone",
  "dose_snoozed",
  "dose_claimed",
  "task_step_completed",
  "task_created",
  "task_removed",
  "medication_created",
  "medication_updated",
  "medication_removed",
  "device_paired",
  "device_removed",
  "member_joined",
  "member_removed",
  "network_updated",
  "time_zone_changed",
] as const;
export type CareEventType = (typeof CARE_EVENT_TYPES)[number];
export type CareHistoryType = CareEventType | "dose_unconfirmed";

export interface CareEvent {
  id: string;
  type: CareHistoryType;
  at: string;
  actorName: string;
  actorIsPerson: boolean;
  subject: string;
  timeZone: string;
  scheduledFor: string | null;
  doseTimeZone: string | null;
}

export interface CareHistoryPage {
  events: CareEvent[];
  nextCursor: string | null;
}
