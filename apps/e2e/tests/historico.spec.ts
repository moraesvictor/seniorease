import type { CareDay } from "@seniorease/domain";
import { button, link, region } from "./support/screens";
import { expect, test } from "./support/test";
import { DAY, HOUR, settled } from "./support/world";

test("o histórico mostra tudo em ordem, por dia e com filtro", async ({ world }) => {
  const { ana, lucia } = await world.family();
  await lucia.medication();
  const phone = await lucia.phone();
  const [dose] = (await ana.day(lucia)).doses;
  await phone.dose("snooze", lucia, dose!);
  await world.travel(DAY);
  await ana.dose("confirm", lucia, dose!);
  await lucia.activity("Caminhar", ["Calçar o tênis"]);

  const page = await world.open(ana, { path: "/family/history" });
  await expect(page.getByRole("heading", { level: 2 })).toHaveText([/^Hoje, 11 de março/, /^Ontem, 10 de março/]);
  const entries = page.locator("main ol > li");
  await expect(entries.first()).toContainText("Ana criou uma atividade: Caminhar");
  await expect(entries.nth(1)).toContainText("Ana confirmou Losartana (10h de 10/03) no lugar de Lúcia");
  await expect(entries.nth(2)).toContainText("Lúcia pediu para lembrar daqui a pouco: Losartana (10h)");
  await button(page, "Remédios").click();
  await expect(page.getByText(/Caminhar/)).toHaveCount(0);
  await expect(entries).toHaveCount(3);
  await button(page, "Mudanças").click();
  await expect(page.getByText(/confirmou/)).toHaveCount(0);
  await expect(page.getByText(/Caminhar/)).toBeVisible();
});

test("Ver mais traz o resto sem repetir nem pular", async ({ world }) => {
  const { ana, lucia } = await world.family();
  await lucia.medication();
  const [dose] = (await ana.day(lucia)).doses;
  for (let round = 0; round < 30; round += 1) {
    await ana.dose("confirm", lucia, dose!);
    await ana.dose("undo", lucia, dose!);
  }
  const page = await world.open(ana, { path: "/family/history" });
  const entries = page.locator("main ol > li");
  await expect(entries).toHaveCount(50);
  await ana.dose("confirm", lucia, dose!);
  await button(page, "Ver mais").click();
  await expect(entries).toHaveCount(62);
  await expect(entries.nth(50)).toBeFocused();
  await expect(page.getByText("Este é o começo do histórico.")).toBeVisible();
  await expect(button(page, "Ver mais")).toHaveCount(0);

  const first = await ana.history(lucia);
  const second = await ana.history(lucia, first.nextCursor!);
  const ids = [...first.events, ...second.events].map(({ id }) => id);
  expect(ids).toHaveLength(63);
  expect(new Set(ids).size).toBe(63);
});

test("nomes de quem saiu e de remédios removidos continuam no histórico", async ({ world }) => {
  const { ana, lucia } = await world.family();
  const bia = await (await world.account("Bia")).join(ana, lucia);
  const { id } = await lucia.medication();
  await bia.dose("confirm", lucia, (await ana.day(lucia)).doses[0]!);
  const member = (await ana.network(lucia)).find(({ name }) => name === "Bia")!;
  await ana.ok("DELETE", `${lucia.path}/members/${member.id}`);
  await ana.ok("DELETE", `${lucia.path}/medications/${id}`);
  const page = await world.open(ana, { path: "/family/history" });
  await settled(page);
  await expect(page.getByText("Bia confirmou Losartana (10h) no lugar de Lúcia")).toBeVisible();
  await expect(page.getByText("Ana tirou Bia da rede de apoio")).toBeVisible();
  await expect(page.getByText("Ana removeu um remédio: Losartana")).toBeVisible();
});

test("um evento do histórico não pode ser alterado no banco", async ({ world }) => {
  const { lucia } = await world.family();
  await expect(world.sql(`update care_events set subject = 'x' where "personId" = $1`, [lucia.id])).rejects.toThrow();
});

test("a dose que ninguém confirmou aparece no histórico e nos dias anteriores", async ({ world }) => {
  const { ana, lucia } = await world.family();
  await lucia.medication({ times: ["08:00", "10:00"] });
  await ana.dose("confirm", lucia, (await ana.day(lucia)).doses[0]!);
  const before = (await ana.history(lucia)).events;
  await world.travel(2 * DAY);

  const page = await world.open(ana);
  await expect(region(page, "Ontem").getByText("Não confirmado")).toHaveCount(2);
  await link(page, "Ver dias anteriores").click();
  await expect(page.getByRole("heading", { name: "Ontem, 11 de março" })).toBeVisible();
  await button(page, "Dia anterior").click();
  const day = region(page, /^Quarta.*10 de março$/);
  await expect(day).toContainText("Confirmado por você, 10h05");
  await expect(day.getByText("Não confirmado")).toHaveCount(1);
  await expect(page.getByText(/não tomou/i)).toHaveCount(0);
  await button(page, "Dia anterior").click();
  await expect(region(page, /^Terça.*9 de março$/)).toContainText("Nenhum remédio neste dia.");

  await link(page, "Histórico").click();
  const entries = page.locator("main ol > li");
  await expect(entries.filter({ hasText: "Losartana (10h): não confirmado" })).toHaveCount(2);
  await expect(entries.filter({ hasText: "Losartana (8h): não confirmado" })).toHaveCount(1);
  await expect(page.getByText(/não tomou/i)).toHaveCount(0);
  const rows = await world.sql(`select type from care_events where "personId" = $1`, [lucia.id]);
  expect(rows).toHaveLength(before.length);
});

test("as páginas juntam ações e doses sem confirmação sem repetir nem pular", async ({ world }) => {
  const { ana, lucia } = await world.family();
  const start = Date.parse("2027-01-29T00:00:00-03:00");
  const since = new Date(start).toISOString();
  await lucia.medication({ times: ["08:00", "20:00"] }, since);
  await lucia.medication({ name: "Metformina", times: ["08:00", "20:00"] }, since);
  for (let day = 0; day < 40; day += 5) {
    const at = new Date(start + day * DAY + 9 * HOUR).toISOString();
    const [dose] = (await ana.ok<CareDay>("GET", `${lucia.path}/day`, undefined, at)).doses;
    const { medicationId, scheduledFor } = dose!;
    await ana.ok("POST", `${lucia.path}/doses/confirm`, { medicationId, scheduledFor }, at);
  }
  const items: { id: string; at: string; type: string }[] = [];
  let cursor: string | undefined;
  do {
    const page = await ana.history(lucia, cursor);
    expect(page.events.length).toBe(page.nextCursor ? 50 : page.events.length);
    items.push(...page.events);
    cursor = page.nextCursor ?? undefined;
  } while (cursor);
  expect(new Set(items.map(({ id }) => id)).size).toBe(items.length);
  expect(items.map(({ at }) => at)).toEqual(items.map(({ at }) => at).sort().reverse());
  expect(items.filter(({ type }) => type === "dose_unconfirmed")).toHaveLength(40 * 4 - 8);
  expect(items.filter(({ type }) => type === "dose_confirmed")).toHaveLength(8);

  const page = await world.open(ana, { path: "/family/history" });
  const entries = page.locator("main ol > li");
  await expect(entries).toHaveCount(50);
  await button(page, "Ver mais").click();
  await expect(entries).toHaveCount(100);
  await expect(entries.nth(50)).toBeFocused();
  expect((await ana.send("GET", `${lucia.path}/history?cursor=${lucia.id}@amanha`)).status).toBe(400);
});
