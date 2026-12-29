import type { StoredDose } from "../modules/medication-alarm";
import { dayLabel, splitStoredDoses, updatedLabel } from "./doses";

const now = new Date(2026, 11, 28, 12, 0).getTime();
const HOUR = 60 * 60_000;

const dose = (hours: number, confirmed = false): StoredDose => ({
  medicationId: String(hours),
  scheduledFor: now + hours * HOUR,
  time: "08:00",
  name: "Losartana",
  instructions: "",
  confirmed,
});

it("separates what is late, taken and next", () => {
  const { pending, confirmed, next } = splitStoredDoses([dose(-13), dose(-2), dose(-1, true), dose(1)], now);
  expect(pending).toEqual([dose(-2)]);
  expect(confirmed).toEqual([dose(-1, true)]);
  expect(next).toEqual([dose(1)]);
});

it("opens a dose ten minutes early, but never the one of tomorrow", () => {
  const early = splitStoredDoses([dose(10 / 60), dose(11 / 60)], now);
  expect(early.pending).toEqual([dose(10 / 60)]);
  expect(early.next).toEqual([dose(11 / 60)]);
  const night = new Date(2026, 11, 28, 23, 55).getTime();
  const tomorrow = { ...dose(0), scheduledFor: night + HOUR / 10 };
  expect(splitStoredDoses([tomorrow], night)).toEqual({ pending: [], confirmed: [], next: [tomorrow] });
});

it("names the day in plain words", () => {
  expect([-24, 0, 24, 48].map((hours) => dayLabel(now + hours * HOUR, now))).toEqual(["Ontem", "Hoje", "Amanhã", "Quarta"]);
});

it("tells when the list was updated", () => {
  expect(updatedLabel(now - 24 * HOUR, now)).toBe("Horários atualizados: ontem, 12:00.");
  expect(updatedLabel(0, now)).toMatch(/ainda não chegaram/);
});
