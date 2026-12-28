import { describe, expect, it } from "vitest";
import { BRAZILIAN_TIME_ZONES, isTimeZone, OTHER_TIME_ZONES, timeZoneLabel } from "./time-zones";

describe("fusos", () => {
  it("só oferece fusos que existem, sem repetir", () => {
    const all = [...BRAZILIAN_TIME_ZONES, ...OTHER_TIME_ZONES].map(({ timeZone }) => timeZone);
    expect(all.filter((timeZone) => !isTimeZone(timeZone))).toEqual([]);
    expect(new Set(all).size).toBe(all.length);
  });

  it.each(["UTC", "Etc/GMT+3", "America/Lugar_Nenhum", "-03:00", "", null, ["America/Manaus"]])("recusa %s", (value) => {
    expect(isTimeZone(value)).toBe(false);
  });

  it("mostra o fuso em palavras, mesmo fora da lista", () => {
    expect(timeZoneLabel("America/Manaus")).toBe("Horário de Manaus");
    expect(timeZoneLabel("America/Eirunepe")).toBe("Horário de Eirunepé");
    expect(timeZoneLabel("Pacific/Fiji")).toBe("Horário de Fiji");
  });
});
