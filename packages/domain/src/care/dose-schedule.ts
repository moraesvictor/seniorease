import type { DoseStatus } from "../entities/care";

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

export const DOSE_NOW_MINUTES = 15;
export const DOSE_EARLY_MINUTES = 60;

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

export function isDoseOpen(scheduledFor: Date, now: Date, timeZone: string): boolean {
  if (scheduledFor.getTime() - now.getTime() > DOSE_EARLY_MINUTES * MINUTE) return false;
  const today = localDate(now, timeZone);
  const date = localDate(scheduledFor, timeZone);
  return date === today || date === addDays(today, -1);
}
