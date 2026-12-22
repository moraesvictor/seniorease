import { describe, expect, it } from "vitest";
import {
  dayBounds,
  doseStatus,
  isCalendarDate,
  isDoseOpen,
  localDate,
  scheduledTimes,
  zonedInstant,
} from "./dose-schedule";

const SP = "America/Sao_Paulo";
const NY = "America/New_York";
const everyDay = [0, 1, 2, 3, 4, 5, 6];
const always = { effectiveFrom: new Date(0), effectiveUntil: null };

describe("zonedInstant", () => {
  it.each([
    ["2026-12-22", "08:00", SP, "2026-12-22T11:00:00.000Z"],
    ["2026-12-22", "23:30", SP, "2026-12-23T02:30:00.000Z"],
    ["2026-01-15", "08:00", NY, "2026-01-15T13:00:00.000Z"],
    ["2026-07-15", "08:00", NY, "2026-07-15T12:00:00.000Z"],
    ["2026-03-08", "01:59", NY, "2026-03-08T06:59:00.000Z"],
    ["2026-03-08", "02:30", NY, "2026-03-08T07:30:00.000Z"],
    ["2026-03-08", "08:00", NY, "2026-03-08T12:00:00.000Z"],
    ["2026-11-01", "01:30", NY, "2026-11-01T05:30:00.000Z"],
    ["2026-11-01", "08:00", NY, "2026-11-01T13:00:00.000Z"],
    ["2026-03-29", "02:30", "Europe/Lisbon", "2026-03-29T01:30:00.000Z"],
    ["2018-11-04", "00:00", SP, "2018-11-04T03:00:00.000Z"],
    ["2026-05-01", "08:00", "Pacific/Kiritimati", "2026-04-30T18:00:00.000Z"],
    ["2026-05-01", "08:00", "Asia/Kolkata", "2026-05-01T02:30:00.000Z"],
  ])("%s %s em %s", (date, time, zone, expected) => {
    expect(zonedInstant(date, time, zone).toISOString()).toBe(expected);
  });

  it("dá 23 e 25 horas aos dias de mudança", () => {
    const hours = (date: string) => {
      const { start, end } = dayBounds(date, NY);
      return (end.getTime() - start.getTime()) / 3_600_000;
    };
    expect([hours("2026-03-08"), hours("2026-11-01"), hours("2026-06-01")]).toEqual([23, 25, 24]);
  });
});

describe("scheduledTimes", () => {
  it("usa o dia da semana do calendário da pessoa", () => {
    const schedule = { ...always, times: ["23:30"], weekdays: [2] };
    expect(scheduledTimes(schedule, "2026-12-22", SP)).toHaveLength(1);
    expect(scheduledTimes(schedule, "2026-12-23", SP)).toHaveLength(0);
  });

  it("não repete a dose quando dois horários caem no mesmo instante", () => {
    const schedule = { ...always, times: ["02:30", "03:30"], weekdays: everyDay };
    expect(scheduledTimes(schedule, "2026-03-08", NY)).toHaveLength(1);
    expect(scheduledTimes(schedule, "2026-03-09", NY)).toHaveLength(2);
  });

  it("respeita o período em que o horário valeu", () => {
    const schedule = {
      times: ["08:00", "12:00", "20:00"],
      weekdays: everyDay,
      effectiveFrom: new Date("2026-12-22T12:00:00Z"),
      effectiveUntil: new Date("2026-12-22T23:00:00Z"),
    };
    expect(scheduledTimes(schedule, "2026-12-22", SP).map((item) => item.time)).toEqual(["12:00"]);
  });
});

describe("doseStatus", () => {
  const scheduledFor = new Date("2026-12-22T11:00:00Z");
  const after = (ms: number) => new Date(scheduledFor.getTime() + ms);

  it("muda exatamente nos limites", () => {
    expect(doseStatus(scheduledFor, after(-1), false)).toBe("later");
    expect(doseStatus(scheduledFor, after(0), false)).toBe("now");
    expect(doseStatus(scheduledFor, after(15 * 60_000), false)).toBe("now");
    expect(doseStatus(scheduledFor, after(15 * 60_000 + 1), false)).toBe("unconfirmed");
    expect(doseStatus(scheduledFor, after(-1), true)).toBe("confirmed");
  });
});

describe("isDoseOpen", () => {
  const now = new Date("2026-12-22T15:00:00Z");

  it.each([
    ["2026-12-22T16:00:00Z", true],
    ["2026-12-22T16:00:01Z", false],
    ["2026-12-21T03:00:00Z", true],
    ["2026-12-21T02:59:00Z", false],
  ])("%s", (scheduledFor, expected) => {
    expect(isDoseOpen(new Date(scheduledFor), now, SP)).toBe(expected);
  });

  it("não abre a dose de amanhã perto da meia-noite", () => {
    expect(isDoseOpen(new Date("2026-12-23T03:10:00Z"), new Date("2026-12-23T02:40:00Z"), SP)).toBe(false);
  });
});

describe("datas", () => {
  it("valida o calendário", () => {
    expect(isCalendarDate("2028-02-29")).toBe(true);
    expect(isCalendarDate("2026-02-29")).toBe(false);
    expect(isCalendarDate("2026-13-01")).toBe(false);
    expect(isCalendarDate("22/12/2026")).toBe(false);
  });

  it("usa o dia local perto da meia-noite", () => {
    expect(localDate(new Date("2026-12-23T02:59:00Z"), SP)).toBe("2026-12-22");
    expect(localDate(new Date("2026-12-23T03:00:00Z"), SP)).toBe("2026-12-23");
  });
});
