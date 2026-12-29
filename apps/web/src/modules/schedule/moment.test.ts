import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { describeMoment, localDate, NO_MOMENT, readMoment } from "./moment";

describe("dia e hora da atividade", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2027, 11, 31, 23, 59));
  });

  afterEach(() => vi.useRealTimers());

  it("acha hoje e amanhã pelo relógio do aparelho, mesmo na virada do ano", () => {
    expect([localDate(), localDate(1)]).toEqual(["2027-12-31", "2028-01-01"]);
    vi.setSystemTime(new Date(2028, 0, 1, 0, 1));
    expect([localDate(), localDate(1)]).toEqual(["2028-01-01", "2028-01-02"]);
  });

  it("sem data continua sendo opcional", () => {
    expect(readMoment(NO_MOMENT)).toEqual({ reminderAt: null });
    expect(describeMoment(NO_MOMENT)).toBe("Sem data marcada.");
  });

  it("pede o que falta em vez de esquecer a data", () => {
    const moment = { ...NO_MOMENT, day: "other" as const };
    expect(readMoment(moment)).toEqual({ problem: expect.stringContaining("Escolha o dia") });
    expect(readMoment({ ...moment, date: "2027-12-31" })).toEqual({ problem: expect.stringContaining("Escolha a hora") });
    expect(readMoment({ ...moment, date: "2027-12-31", time: "08:00", draft: { hour: "9", minute: "" } })).toEqual({
      problem: expect.stringContaining("Você escreveu 9h"),
    });
  });

  it("junta dia e hora no relógio do aparelho e aceita hora que já passou", () => {
    const moment = { ...NO_MOMENT, day: "near" as const, date: "2027-12-31", time: "00:00" };
    expect(readMoment(moment)).toEqual({ reminderAt: new Date(2027, 11, 31, 0, 0) });
    expect(describeMoment(moment)).toBe("Marcado para sexta-feira, 31 de dezembro, às 0h (meia-noite).");
    expect(describeMoment({ ...moment, date: "2028-01-01" })).toContain("1 de janeiro de 2028");
  });
});
