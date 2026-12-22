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
}

export interface CareOverview {
  personId: string;
  name: string;
  managed: boolean;
  network: CareMember[];
  caringFor: CaredPerson[];
}

export type CreateInviteInput =
  | { kind: "person"; relationship: string }
  | { kind: "member"; personId: string; role: CareRole; relationship: string };

export interface CreatedInvite {
  code: string;
  expiresAt: string;
}

export interface InvitePreview {
  kind: "person" | "member";
  inviterName: string;
  personName: string | null;
  role: CareRole;
  relationship: string;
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

export interface DoseKey {
  medicationId: string;
  scheduledFor: string;
}

export interface Dose extends DoseKey {
  name: string;
  instructions: string;
  time: string;
  status: DoseStatus;
  confirmedBy: DoseActor | null;
  claimedBy: DoseActor | null;
}

export interface CareDay {
  personId: string;
  date: string;
  timeZone: string;
  doses: Dose[];
}
