import { describe, expect, it } from "vitest";
import {
  dayBounds,
  doseStatus,
  isCalendarDate,
  isDoseOpen,
  isDoseSoon,
  localDate,
  missedDoses,
  plannedDoses,
  resumeInTimeZone,
  scheduledTimes,
  slotKey,
  takenAtProblem,
  zonedInstant,
  type MedicationSchedule,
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

describe("isDoseSoon", () => {
  it("começa 10 minutos antes da hora", () => {
    const scheduledFor = new Date("2026-12-22T11:00:00Z");
    expect(isDoseSoon(scheduledFor, new Date("2026-12-22T10:49:59Z"))).toBe(false);
    expect(isDoseSoon(scheduledFor, new Date("2026-12-22T10:50:00Z"))).toBe(true);
  });
});

describe("isDoseOpen", () => {
  const now = new Date("2026-12-22T15:00:00Z");
  const present = { now, today: "2026-12-22" };

  it.each([
    ["2026-12-22", "2026-12-22T16:00:00Z", true, true],
    ["2026-12-22", "2026-12-22T16:00:01Z", false, false],
    ["2026-12-22", "2026-12-22T03:00:00Z", true, true],
    ["2026-12-21", "2026-12-22T02:59:00Z", true, false],
    ["2026-12-21", "2026-12-21T03:00:00Z", true, false],
    ["2026-12-20", "2026-12-21T02:59:00Z", false, false],
  ])("%s %s", (date, scheduledFor, family, person) => {
    const dose = { date, scheduledFor: new Date(scheduledFor) };
    expect(isDoseOpen(dose, present)).toBe(family);
    expect(isDoseOpen(dose, present, true)).toBe(person);
  });

  it("deixa a pessoa confirmar a dose de ontem até 12 horas depois", () => {
    const dose = { date: "2026-12-21", scheduledFor: new Date("2026-12-22T02:50:00Z") };
    const at = (instant: string) => isDoseOpen(dose, { now: new Date(instant), today: "2026-12-22" }, true);
    expect(at("2026-12-22T14:50:00.000Z")).toBe(true);
    expect(at("2026-12-22T14:50:00.001Z")).toBe(false);
  });

  it("não abre a dose de amanhã perto da meia-noite", () => {
    const dose = { date: "2026-12-23", scheduledFor: new Date("2026-12-23T03:10:00Z") };
    expect(isDoseOpen(dose, { now: new Date("2026-12-23T02:40:00Z"), today: "2026-12-22" })).toBe(false);
  });
});

const MANAUS = "America/Manaus";
const medication = (changes: Partial<MedicationSchedule> = {}): MedicationSchedule => ({
  ...always,
  medicationId: "losartana",
  times: ["08:00", "10:00", "20:00"],
  weekdays: everyDay,
  timeZone: SP,
  ...changes,
});

function moved(schedule: MedicationSchedule, now: string, timeZone: string): MedicationSchedule[] {
  const at = new Date(now);
  return [
    { ...schedule, effectiveUntil: at },
    { ...schedule, timeZone, effectiveFrom: resumeInTimeZone(at, schedule.timeZone, timeZone, schedule.effectiveFrom) },
  ];
}

const slots = (schedules: MedicationSchedule[], date: string, confirmed: string[] = []) =>
  plannedDoses(schedules, date, new Set(confirmed))
    .sort((a, b) => a.time.localeCompare(b.time))
    .map(({ time, scheduledFor, schedule }) => [time, schedule.timeZone, scheduledFor.toISOString().slice(0, 16)]);

describe("mudança de fuso", () => {
  const toManaus = moved(medication(), "2026-12-22T13:05:00Z", MANAUS);

  it("mantém os dias anteriores no fuso em que aconteceram", () => {
    expect(slots(toManaus, "2026-12-21")).toEqual(slots([medication()], "2026-12-21"));
    expect(slots(toManaus, "2026-12-23").every(([, zone]) => zone === MANAUS)).toBe(true);
  });

  it("não repete nem perde uma dose que esperava confirmação", () => {
    expect(slots(toManaus, "2026-12-22")).toEqual([
      ["08:00", SP, "2026-12-22T11:00"],
      ["10:00", MANAUS, "2026-12-22T14:00"],
      ["20:00", MANAUS, "2026-12-23T00:00"],
    ]);
  });

  it("não pede de novo a dose que já foi confirmada", () => {
    const confirmed = [slotKey("losartana", "2026-12-22", "10:00")];
    expect(slots(toManaus, "2026-12-22", confirmed).map(([time]) => time)).toEqual(["08:00", "20:00"]);
  });

  it("mostra a dose que o relógio pulou ao ir para um fuso adiantado", () => {
    const toBrasilia = moved(medication({ times: ["10:00", "10:30"], timeZone: MANAUS }), "2026-12-22T14:05:00Z", SP);
    expect(slots(toBrasilia, "2026-12-22")).toEqual([
      ["10:00", MANAUS, "2026-12-22T14:00"],
      ["10:30", SP, "2026-12-22T13:30"],
    ]);
  });

  it("volta ao normal quando o fuso errado é corrigido em seguida", () => {
    const [first, wrong] = moved(medication(), "2026-12-22T13:05:00Z", "Asia/Tokyo");
    const back = [first!, ...moved(wrong!, "2026-12-22T13:06:00Z", SP)];
    expect(slots(back, "2026-12-22")).toEqual(slots([medication()], "2026-12-22"));
  });

  it("não cobra horário de antes do cadastro do remédio", () => {
    const recent = medication({ times: ["10:30"], timeZone: MANAUS, effectiveFrom: new Date("2026-12-22T13:45:00Z") });
    expect(slots(moved(recent, "2026-12-22T14:01:00Z", SP), "2026-12-22")).toEqual([]);
  });

  it("acerta o relógio no dia da mudança para o horário de verão", () => {
    const toNewYork = moved(medication({ times: ["02:30", "08:00"] }), "2026-03-08T04:00:00Z", NY);
    expect(slots(toNewYork, "2026-03-08")).toEqual([
      ["02:30", NY, "2026-03-08T07:30"],
      ["08:00", NY, "2026-03-08T12:00"],
    ]);
  });
});

describe("missedDoses", () => {
  const now = new Date("2026-12-22T15:00:00Z");
  const query = { now, timeZone: SP, limit: 100, until: now, since: null, after: null };
  const started = medication({ times: ["08:00", "23:50"], effectiveFrom: new Date("2026-12-19T12:00:00Z") });
  const list = (schedules: MedicationSchedule[], changes = {}, confirmed: string[] = []) =>
    missedDoses(schedules, new Set(confirmed), { ...query, ...changes }).map(({ date, time }) => `${date} ${time}`);

  it("traz só o que terminou sem confirmação, do mais novo para o mais antigo", () => {
    const confirmed = [slotKey("losartana", "2026-12-20", "23:50")];
    expect(list([started], {}, confirmed)).toEqual([
      "2026-12-21 23:50",
      "2026-12-21 08:00",
      "2026-12-20 08:00",
      "2026-12-19 23:50",
    ]);
  });

  it("espera a pessoa ter a chance de confirmar a dose da noite", () => {
    expect(list([started], { now: new Date("2026-12-22T14:00:00Z") })[0]).toBe("2026-12-21 08:00");
  });

  it("divide em páginas sem repetir nem pular, mesmo no mesmo horário", () => {
    const schedules = [started, { ...started, medicationId: "metformina" }, { ...started, medicationId: "aspirina" }];
    const all = missedDoses(schedules, new Set(), query);
    const pages: typeof all = [];
    let position: { until: Date; after: string | null } = { until: now, after: null };
    for (let page = missedDoses(schedules, new Set(), { ...query, limit: 2 }); page.length > 0; ) {
      pages.push(...page);
      const last = page[page.length - 1]!;
      position = { until: last.scheduledFor, after: last.schedule.medicationId };
      page = missedDoses(schedules, new Set(), { ...query, ...position, limit: 2 });
    }
    expect(all).toHaveLength(15);
    expect(pages).toEqual(all);
  });

  it("para no evento mais antigo da página", () => {
    expect(list([started], { since: new Date("2026-12-21T11:00:00Z") })).toEqual(["2026-12-21 23:50", "2026-12-21 08:00"]);
  });

  it("conta certo nos dias de mudança de horário", () => {
    const schedule = medication({ times: ["01:30", "02:30"], timeZone: NY, effectiveFrom: new Date("2026-10-31T12:00:00Z") });
    const later = new Date("2026-11-03T12:00:00Z");
    expect(list([schedule], { now: later, until: later, timeZone: NY })).toEqual([
      "2026-11-02 02:30",
      "2026-11-02 01:30",
      "2026-11-01 02:30",
      "2026-11-01 01:30",
    ]);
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

describe("takenAtProblem", () => {
  const MINUTE = 60_000;
  const HOUR = 60 * MINUTE;
  const DAY = 24 * HOUR;
  const morning = { scheduledFor: new Date("2027-03-10T11:00:00Z"), timeZone: "America/Sao_Paulo" };
  const night = { scheduledFor: new Date("2027-03-11T02:50:00Z"), timeZone: "America/Sao_Paulo" };
  const after = (from: Date, milliseconds: number) => new Date(from.getTime() + milliseconds);

  it.each([
    ["5 minutos à frente", 5 * MINUTE, null],
    ["mais de 5 minutos à frente", 5 * MINUTE + 1, "future"],
    ["agora", 0, null],
    ["há 7 dias", -7 * DAY, null],
    ["há mais de 7 dias", -7 * DAY - 1, "expired"],
  ])("relógio %s", (_name, difference, expected) => {
    const takenAt = after(morning.scheduledFor, 5 * MINUTE);
    expect(takenAtProblem(morning, takenAt, after(takenAt, -difference))).toBe(expected);
  });

  it.each([
    ["uma hora antes", morning, -HOUR, null],
    ["mais de uma hora antes", morning, -HOUR - 1, "closed"],
    ["no fim do mesmo dia", morning, 16 * HOUR - 1, null],
    ["no dia seguinte, depois de 12 horas", morning, 16 * HOUR, "closed"],
    ["12 horas depois, já no dia seguinte", night, 12 * HOUR, null],
    ["mais de 12 horas depois, no dia seguinte", night, 12 * HOUR + 1, "closed"],
  ])("toque %s", (_name, dose, difference, expected) => {
    const takenAt = after(dose.scheduledFor, difference);
    expect(takenAtProblem(dose, takenAt, after(takenAt, 2 * DAY))).toBe(expected);
  });
});
