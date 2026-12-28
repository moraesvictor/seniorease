import { BRAZILIAN_TIME_ZONES, isTimeZone, OTHER_TIME_ZONES } from "@seniorease/domain";
import { describe, expect, it } from "vitest";
import { PLACE_TIME_ZONES, searchPlaces } from "./places";
import { sameClock } from "./time-zone-field";

const NOW = Date.parse("2026-12-28T15:00:00.000Z");
const first = (text: string) => searchPlaces(text)[0];
const zones = (text: string, name: string) =>
  searchPlaces(text)
    .filter((place) => place.name === name)
    .map(({ timeZone }) => timeZone)
    .sort();

const hoursFromUtc = (timeZone: string) => {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone, timeZoneName: "longOffset" }).formatToParts(NOW);
  return Number(parts.find(({ type }) => type === "timeZoneName")!.value.slice(3, 6));
};

describe("busca de lugares", () => {
  it.each([
    ["Acre", -5],
    ["Alagoas", -3],
    ["Amapá", -3],
    ["Bahia", -3],
    ["Ceará", -3],
    ["Distrito Federal", -3],
    ["Espírito Santo", -3],
    ["Fernando de Noronha", -2],
    ["Goiás", -3],
    ["Maranhão", -3],
    ["Mato Grosso", -4],
    ["Mato Grosso do Sul", -4],
    ["Minas Gerais", -3],
    ["Pará", -3],
    ["Paraíba", -3],
    ["Paraná", -3],
    ["Pernambuco", -3],
    ["Piauí", -3],
    ["Rio de Janeiro", -3],
    ["Rio Grande do Norte", -3],
    ["Rio Grande do Sul", -3],
    ["Rondônia", -4],
    ["Roraima", -4],
    ["Santa Catarina", -3],
    ["São Paulo", -3],
    ["Sergipe", -3],
    ["Tocantins", -3],
  ])("%s é o primeiro resultado, na hora certa", (name, hours) => {
    expect(first(name)?.name).toBe(name);
    expect(hoursFromUtc(first(name)!.timeZone)).toBe(hours);
  });

  it("mostra as duas horas do Amazonas", () => {
    const options = searchPlaces("amazonas");
    expect(options.map(({ name, timeZone }) => [name, hoursFromUtc(timeZone)])).toEqual([
      ["Amazonas, maior parte", -4],
      ["Amazonas, parte oeste", -5],
    ]);
    expect(zones("eirunepe", "Eirunepé")).toEqual(["America/Eirunepe"]);
    expect(zones("Manaus", "Manaus")).toEqual(["America/Manaus"]);
  });

  it.each(["Tabatinga", "Lábrea", "Boca do Acre"])("não adivinha a hora de %s, onde as fontes divergem", (city) => {
    expect(zones(city, city)).toEqual(["America/Eirunepe", "America/Manaus"]);
  });

  it("acha Portugal com os Açores à parte", () => {
    expect(searchPlaces("Portugal").map(({ timeZone }) => timeZone)).toEqual(["Europe/Lisbon", "Atlantic/Azores"]);
  });

  it("mostra a ilha junto de Pernambuco e os horários de cada parte dos Estados Unidos", () => {
    expect(searchPlaces("Pernambuco").map(({ name }) => name)).toEqual(["Pernambuco", "Fernando de Noronha"]);
    expect(searchPlaces("Estados Unidos").length).toBe(7);
    expect(searchPlaces("Orlando").map(({ name }) => name)).toEqual(["Orlando", "Estados Unidos, leste"]);
  });

  it.each([
    ["sao paulo", "São Paulo"],
    ["SÃO PAULO", "São Paulo"],
    ["  rio  de jan", "Rio de Janeiro"],
    ["am", "Amazonas, maior parte"],
    ["ji parana", "Ji-Paraná"],
    ["japao", "Japão"],
    ["Paises Baixos", "Holanda"],
    ["florida", "Estados Unidos, leste"],
  ])("aceita %s", (text, name) => {
    expect(first(text)?.name).toBe(name);
  });

  it.each(["", " ", "a", "de", "Nárnia"])("não inventa resultado para %j", (text) => {
    expect(searchPlaces(text)).toEqual([]);
  });

  it("só usa horários que existem e que têm nome em português", () => {
    expect(PLACE_TIME_ZONES.filter((timeZone) => !isTimeZone(timeZone))).toEqual([]);
    const named = [...BRAZILIAN_TIME_ZONES, ...OTHER_TIME_ZONES].map(({ timeZone }) => timeZone);
    expect(PLACE_TIME_ZONES.filter((timeZone) => !named.includes(timeZone))).toEqual([]);
    expect(named.filter((timeZone) => !PLACE_TIME_ZONES.includes(timeZone))).toEqual([]);
  });
});

describe("mesmo horário", () => {
  it.each([
    ["America/Sao_Paulo", "America/Recife", true],
    ["America/Sao_Paulo", "America/Manaus", false],
    ["America/Manaus", "America/New_York", false],
    ["Europe/Lisbon", "Europe/London", true],
    ["America/Rio_Branco", "America/Eirunepe", true],
  ])("%s e %s: %s", (one, other, expected) => {
    expect(sameClock(one, other, NOW)).toBe(expected);
  });

  it("não chama de igual quem só coincide em parte do ano", () => {
    const winter = Date.parse("2027-01-10T12:00:00.000Z");
    expect(sameClock("America/Phoenix", "America/Denver", winter)).toBe(false);
    expect(sameClock("Africa/Luanda", "Europe/Paris", winter)).toBe(false);
  });
});
