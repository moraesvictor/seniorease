import { button } from "./support/screens";
import { expect, test } from "./support/test";
import { DAY, settled } from "./support/world";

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
