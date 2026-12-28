import { describe, expect, it } from "vitest";
import { describeTime, draftProblem, periodOf, readDraft, twelveHoursApart } from "./time";

describe("horário em palavras", () => {
  it.each([
    ["00:00", "0h (meia-noite)", "Madrugada"],
    ["00:30", "0h30 da madrugada", "Madrugada"],
    ["05:59", "5h59 da madrugada", "Madrugada"],
    ["06:00", "6h da manhã", "Manhã"],
    ["08:00", "8h da manhã", "Manhã"],
    ["12:00", "12h (meio-dia)", "Tarde"],
    ["12:30", "12h30 da tarde", "Tarde"],
    ["14:05", "14h05 (2h05 da tarde)", "Tarde"],
    ["18:00", "18h (6h da noite)", "Noite"],
    ["20:00", "20h (8h da noite)", "Noite"],
    ["23:59", "23h59 (11h59 da noite)", "Noite"],
  ])("%s vira %s", (time, text, period) => {
    expect(describeTime(time)).toBe(text);
    expect(periodOf(time).label).toBe(period);
  });

  it.each([
    ["08:15", ["08:15", "20:15"]],
    ["20:15", ["08:15", "20:15"]],
    ["00:00", ["00:00", "12:00"]],
    ["12:00", ["00:00", "12:00"]],
  ])("oferece as duas metades do dia de %s", (time, options) => {
    expect(twelveHoursApart(time)).toEqual(options);
  });
});

describe("horário escrito", () => {
  it("aceita qualquer minuto e completa os zeros", () => {
    expect(readDraft({ hour: "7", minute: "" })).toEqual({ time: "07:00" });
    expect(readDraft({ hour: "0", minute: "7" })).toEqual({ time: "00:07" });
    expect(readDraft({ hour: "23", minute: "59" })).toEqual({ time: "23:59" });
  });

  it.each([
    [{ hour: "24", minute: "" }, "de 0 a 23"],
    [{ hour: "8", minute: "60" }, "de 0 a 59"],
    [{ hour: "", minute: "30" }, "Escreva a hora"],
  ])("recusa %o", (draft, text) => {
    expect(readDraft(draft)).toEqual({ problem: expect.stringContaining(text) });
    expect(draftProblem(draft, [])).toContain("Falta terminar");
  });

  it("só avisa quando algo se perderia", () => {
    expect(draftProblem(null, [])).toBeNull();
    expect(draftProblem({ hour: "", minute: "" }, [])).toBeNull();
    expect(draftProblem({ hour: "8", minute: "" }, ["08:00"])).toBeNull();
    expect(draftProblem({ hour: "8", minute: "" }, ["20:00"])).toContain("Você escreveu 8h");
  });
});
