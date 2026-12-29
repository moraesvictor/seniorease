import type { DoseStatus } from "../entities/care";

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

export const DOSE_NOW_MINUTES = 15;
export const DOSE_SOON_MINUTES = 10;
export const DOSE_EARLY_MINUTES = 60;
export const DOSE_CARRY_HOURS = 12;
export const DOSE_DELIVERY_DAYS = 7;
export const DOSE_CLOCK_MINUTES = 5;

export interface ScheduledTime {
  time: string;
  scheduledFor: Date;
}

export interface DoseSchedule {
  times: string[];
  weekdays: number[];
  effectiveFrom: Date;
  effectiveUntil: Date | null;
}

export interface MedicationSchedule extends DoseSchedule {
  medicationId: string;
  timeZone: string;
}

export interface PlannedDose<T extends MedicationSchedule> extends ScheduledTime {
  date: string;
  schedule: T;
}

export interface MissedDosesQuery {
  now: Date;
  timeZone: string;
  limit: number;
  until: Date;
  since: Date | null;
  after: string | null;
}

const formatters = new Map<string, Intl.DateTimeFormat>();

function formatterFor(timeZone: string): Intl.DateTimeFormat {
  let formatter = formatters.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat("en-US", {
      timeZone,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
    formatters.set(timeZone, formatter);
  }
  return formatter;
}

function localAsUtc(instant: number, timeZone: string): number {
  const parts: Record<string, number> = {};
  for (const { type, value } of formatterFor(timeZone).formatToParts(instant)) parts[type] = Number(value);
  return Date.UTC(parts.year!, parts.month! - 1, parts.day!, parts.hour!, parts.minute!, parts.second!);
}

function offsetAt(instant: number, timeZone: string): number {
  return localAsUtc(instant, timeZone) - Math.floor(instant / 1000) * 1000;
}

export function isCalendarDate(value: string): boolean {
  if (!/^2\d{3}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(value);
}

export function addDays(date: string, days: number): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * DAY).toISOString().slice(0, 10);
}

export function localDate(instant: Date, timeZone: string): string {
  return new Date(localAsUtc(instant.getTime(), timeZone)).toISOString().slice(0, 10);
}

export function localTime(instant: Date, timeZone: string): string {
  return new Date(localAsUtc(instant.getTime(), timeZone)).toISOString().slice(11, 16);
}

export function zonedInstant(date: string, time: string, timeZone: string): Date {
  const local = Date.parse(`${date}T${time}:00Z`);
  const before = offsetAt(local - DAY, timeZone);
  const after = offsetAt(local + DAY, timeZone);
  const matches = [local - before, local - after].filter(
    (instant) => localAsUtc(instant, timeZone) === local,
  );
  return new Date(matches.length > 0 ? Math.min(...matches) : local - before);
}

export function dayBounds(date: string, timeZone: string): { start: Date; end: Date } {
  return {
    start: zonedInstant(date, "00:00", timeZone),
    end: zonedInstant(addDays(date, 1), "00:00", timeZone),
  };
}

export function scheduledTimes(schedule: DoseSchedule, date: string, timeZone: string): ScheduledTime[] {
  if (!schedule.weekdays.includes(new Date(`${date}T00:00:00Z`).getUTCDay())) return [];
  const byInstant = new Map<number, ScheduledTime>();
  for (const time of [...schedule.times].sort()) {
    const scheduledFor = zonedInstant(date, time, timeZone);
    if (scheduledFor < schedule.effectiveFrom) continue;
    if (schedule.effectiveUntil && scheduledFor >= schedule.effectiveUntil) continue;
    if (!byInstant.has(scheduledFor.getTime())) byInstant.set(scheduledFor.getTime(), { time, scheduledFor });
  }
  return [...byInstant.values()];
}

export function doseStatus(scheduledFor: Date, now: Date, confirmed: boolean): DoseStatus {
  if (confirmed) return "confirmed";
  const elapsed = now.getTime() - scheduledFor.getTime();
  if (elapsed < 0) return "later";
  return elapsed <= DOSE_NOW_MINUTES * MINUTE ? "now" : "unconfirmed";
}

export function isDoseSoon(scheduledFor: Date, now: Date): boolean {
  return scheduledFor.getTime() - now.getTime() <= DOSE_SOON_MINUTES * MINUTE;
}

export function isDoseCarried(scheduledFor: Date, now: Date): boolean {
  return now.getTime() - scheduledFor.getTime() <= DOSE_CARRY_HOURS * 60 * MINUTE;
}

export function isDoseOpen(
  { date, scheduledFor }: { date: string; scheduledFor: Date },
  { now, today }: { now: Date; today: string },
  forPerson = false,
): boolean {
  if (scheduledFor.getTime() - now.getTime() > DOSE_EARLY_MINUTES * MINUTE) return false;
  if (date === today) return true;
  return date === addDays(today, -1) && (!forPerson || isDoseCarried(scheduledFor, now));
}

export type TakenAtProblem = "future" | "expired" | "closed";

export function takenAtProblem(
  { scheduledFor, timeZone }: { scheduledFor: Date; timeZone: string },
  takenAt: Date,
  now: Date,
): TakenAtProblem | null {
  const delay = now.getTime() - takenAt.getTime();
  if (delay < -DOSE_CLOCK_MINUTES * MINUTE) return "future";
  if (delay > DOSE_DELIVERY_DAYS * DAY) return "expired";
  const dose = { date: localDate(scheduledFor, timeZone), scheduledFor };
  return isDoseOpen(dose, { now: takenAt, today: localDate(takenAt, timeZone) }, true) ? null : "closed";
}

export function slotKey(medicationId: string, date: string, time: string): string {
  return `${medicationId}|${date}|${time}`;
}

function byAge(a: DoseSchedule, b: DoseSchedule): number {
  const end = (schedule: DoseSchedule) => schedule.effectiveUntil?.getTime() ?? Infinity;
  if (a.effectiveFrom.getTime() !== b.effectiveFrom.getTime()) {
    return a.effectiveFrom.getTime() - b.effectiveFrom.getTime();
  }
  return end(a) === end(b) ? 0 : end(a) - end(b);
}

export function plannedDoses<T extends MedicationSchedule>(
  schedules: T[],
  date: string,
  confirmedSlots: ReadonlySet<string> = new Set(),
): PlannedDose<T>[] {
  const start = Date.parse(`${date}T00:00:00Z`);
  const bySlot = new Map<string, PlannedDose<T>>();
  for (const schedule of [...schedules].sort(byAge)) {
    if (schedule.effectiveFrom.getTime() > start + 2 * DAY) continue;
    if (schedule.effectiveUntil && schedule.effectiveUntil.getTime() < start - DAY) continue;
    for (const item of scheduledTimes(schedule, date, schedule.timeZone)) {
      const slot = slotKey(schedule.medicationId, date, item.time);
      if (!confirmedSlots.has(slot)) bySlot.set(slot, { ...item, date, schedule });
    }
  }
  return [...bySlot.values()];
}

export function resumeInTimeZone(now: Date, from: string, to: string, effectiveFrom: Date): Date {
  const sameClock = zonedInstant(localDate(now, from), localTime(now, from), to);
  return new Date(Math.max(Math.min(now.getTime(), sameClock.getTime()), effectiveFrom.getTime()));
}

function follows({ schedule }: PlannedDose<MedicationSchedule>, medicationId: string | null): boolean {
  return medicationId === null || schedule.medicationId < medicationId;
}

export function missedDoses<T extends MedicationSchedule>(
  schedules: T[],
  confirmedSlots: ReadonlySet<string>,
  { now, timeZone, limit, until, since, after }: MissedDosesQuery,
): PlannedDose<T>[] {
  if (schedules.length === 0) return [];
  const first = Math.min(...schedules.map(({ effectiveFrom }) => effectiveFrom.getTime()));
  const oldest = Math.max(first, since?.getTime() ?? 0);
  const lastDate = new Date(oldest - DAY).toISOString().slice(0, 10);
  const present = { now, today: localDate(now, timeZone) };
  const missed: PlannedDose<T>[] = [];
  let extraDays = 2;
  for (
    let date = new Date(until.getTime() + DAY).toISOString().slice(0, 10);
    date >= lastDate && extraDays > 0;
    date = addDays(date, -1)
  ) {
    if (missed.length >= limit) extraDays -= 1;
    missed.push(
      ...plannedDoses(schedules, date, confirmedSlots).filter(
        (dose) =>
          (dose.scheduledFor < until || (dose.scheduledFor.getTime() === until.getTime() && follows(dose, after))) &&
          dose.scheduledFor.getTime() >= oldest &&
          dose.scheduledFor < now &&
          !isDoseOpen(dose, present, true),
      ),
    );
  }
  return missed
    .sort(
      (a, b) =>
        b.scheduledFor.getTime() - a.scheduledFor.getTime() ||
        (a.schedule.medicationId < b.schedule.medicationId ? 1 : -1),
    )
    .slice(0, limit);
}
