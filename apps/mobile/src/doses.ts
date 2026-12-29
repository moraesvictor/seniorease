import type { StoredDose } from "../modules/medication-alarm";

const HOUR_MS = 60 * 60_000;
const PAST_LIMIT_MS = 12 * HOUR_MS;
const SOON_MS = 10 * 60_000;
const NEXT_LIMIT = 6;

export const isSameDose = (a: StoredDose, b: StoredDose) =>
  a.medicationId === b.medicationId && a.scheduledFor === b.scheduledFor;

export function splitStoredDoses(doses: StoredDose[], now: number) {
  const recent = doses.filter((dose) => now - dose.scheduledFor <= PAST_LIMIT_MS);
  const isOpen = ({ scheduledFor }: StoredDose) =>
    scheduledFor <= now || (scheduledFor - now <= SOON_MS && dayNumber(new Date(scheduledFor)) === dayNumber(new Date(now)));
  return {
    pending: recent.filter((dose) => !dose.confirmed && isOpen(dose)),
    confirmed: recent.filter((dose) => dose.confirmed),
    next: recent.filter((dose) => !dose.confirmed && !isOpen(dose)).slice(0, NEXT_LIMIT),
  };
}

const dayNumber = (date: Date) => Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / (24 * HOUR_MS);

const WEEKDAYS = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];

export function dayLabel(instant: number, now: number): string {
  const date = new Date(instant);
  const days = dayNumber(date) - dayNumber(new Date(now));
  if (days === 0) return "Hoje";
  if (days === 1) return "Amanhã";
  if (days === -1) return "Ontem";
  return WEEKDAYS[date.getDay()]!;
}

export function updatedLabel(syncedAt: number, now: number): string {
  if (syncedAt === 0) return "Os horários ainda não chegaram neste celular.";
  const date = new Date(syncedAt);
  const time = [date.getHours(), date.getMinutes()].map((part) => String(part).padStart(2, "0")).join(":");
  return `Horários atualizados: ${dayLabel(syncedAt, now).toLowerCase()}, ${time}.`;
}
