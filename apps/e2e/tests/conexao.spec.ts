import { alert, button, region } from "./support/screens";
import { expect, test } from "./support/test";
import { MINUTE, settled } from "./support/world";

const CONFIRM = "**/doses/confirm";

test("sem internet a dose nunca aparece como confirmada e dá para tentar de novo", async ({ world }) => {
  const { ana, lucia } = await world.family();
  await lucia.medication();
  const page = await world.open(await lucia.phone());
  await settled(page);
  await page.context().setOffline(true);
  await button(page, "Já tomei").click();
  await expect(alert(page).first()).toContainText("Confira a internet");
  await expect(page.getByText("Tudo certo!")).toHaveCount(0);
  await expect(button(page, "Já tomei")).toBeEnabled();
  expect((await ana.day(lucia)).doses[0]?.status).toBe("now");

  await page.context().setOffline(false);
  await button(page, "Já tomei").click();
  await expect(page.getByRole("heading", { name: "Tudo certo!" })).toBeVisible();
  expect((await ana.day(lucia)).doses[0]?.status).toBe("confirmed");
});

test("a pessoa fica sabendo que a tela pode estar atrasada", async ({ world }) => {
  const { lucia } = await world.family();
  await lucia.medication();
  const page = await world.open(await lucia.phone());
  await settled(page);
  await page.context().setOffline(true);
  await world.travel(MINUTE);
  await expect(page.getByText("Não foi possível atualizar agora. Esta tela pode estar atrasada.")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Losartana" })).toBeVisible();
  await page.context().setOffline(false);
  await world.travel(MINUTE);
  await expect(page.getByText(/pode estar atrasada/)).toHaveCount(0);
});

test("com o servidor lento, só confirma depois da resposta", async ({ world }) => {
  const { lucia } = await world.family();
  await lucia.medication();
  const page = await world.open(await lucia.phone());
  let answer = () => {};
  const answered = new Promise<void>((resolve) => (answer = resolve));
  await page.route(CONFIRM, async (route) => {
    await answered;
    await route.continue();
  });
  await button(page, "Já tomei").click();
  await expect(button(page, "Salvando...")).toBeDisabled();
  await expect(page.getByText("Tudo certo!")).toHaveCount(0);
  answer();
  await expect(page.getByRole("heading", { name: "Tudo certo!" })).toBeVisible();
});

test("servidor com erro não confirma e deixa tentar de novo", async ({ world }) => {
  const { ana, lucia } = await world.family();
  await lucia.medication();
  const page = await world.open(await lucia.phone());
  await page.route(CONFIRM, (route) => route.fulfill({ status: 503, json: { message: "x" } }));
  await button(page, "Já tomei").click();
  await expect(alert(page)).toHaveText("Não foi possível confirmar agora. Tente de novo.");
  await expect(button(page, "Já tomei")).toBeEnabled();
  expect((await ana.day(lucia)).doses[0]?.status).toBe("now");
});

test("resposta perdida depois de salvar aparece como confirmada", async ({ world }) => {
  const { ana, lucia } = await world.family();
  await lucia.medication();
  const page = await world.open(await lucia.phone());
  await page.route(CONFIRM, async (route) => {
    await route.fetch();
    await route.abort();
  });
  await button(page, "Já tomei").click();
  await expect(region(page, "Tudo certo!")).toContainText("Você confirmou às 10h05.");
  await expect(alert(page)).toHaveCount(0);
  const { events } = await ana.history(lucia);
  expect(events.filter(({ type }) => type === "dose_confirmed")).toHaveLength(1);
});

test("sem resposta por 20 segundos, a tela confere o dia, avisa e devolve o botão", async ({ world }) => {
  const { ana, lucia } = await world.family();
  await lucia.medication();
  const page = await world.open(await lucia.phone());
  await page.route(CONFIRM, () => undefined);
  await button(page, "Já tomei").click();
  await expect(button(page, "Salvando...")).toBeDisabled();
  const checked = page.waitForResponse((response) => response.url().endsWith("/day") && response.ok());
  await world.travel(21_000);
  await checked;
  await expect(alert(page)).toContainText("Confira a internet");
  await expect(button(page, "Já tomei")).toBeEnabled();
  expect((await ana.day(lucia)).doses[0]?.status).toBe("now");
  await page.unroute(CONFIRM);
  await button(page, "Já tomei").click();
  await expect(page.getByRole("heading", { name: "Tudo certo!" })).toBeVisible();
});

test("pedir mais tempo no celular e desfazer na família sem resposta também devolvem a tela", async ({ world }) => {
  const { ana, lucia } = await world.family();
  await lucia.medication();
  const page = await world.open(await lucia.phone());
  await page.route("**/doses/snooze", () => undefined);
  await button(page, "Lembrar daqui a pouco").click();
  await expect(button(page, "Já tomei")).toBeDisabled();
  await world.travel(21_000);
  await expect(alert(page)).toContainText("Confira a internet");
  await button(page, "Já tomei").click();
  await expect(page.getByRole("heading", { name: "Tudo certo!" })).toBeVisible();
  const family = await world.open(ana);
  await family.route("**/doses/undo", async (route) => {
    await route.fetch();
  });
  await button(family, "Desfazer: Losartana, 10h").click();
  await expect.poll(async () => (await ana.day(lucia)).doses[0]?.status).toBe("now");
  await world.travel(21_000);
  await expect(button(family, "Já tomou: Losartana, 10h")).toBeEnabled();
  await expect(alert(family)).toHaveCount(0);
  await world.travel(MINUTE);
  await expect(button(page, "Já tomei")).toBeEnabled();
  await expect(alert(page)).toHaveCount(0);
});

test("uma atualização sem resposta não impede as próximas", async ({ world }) => {
  const { lucia } = await world.family();
  await lucia.medication({ times: ["10:00", "10:06"] });
  const page = await world.open(await lucia.phone());
  await settled(page);
  await page.route("**/day", () => undefined);
  await world.travel(MINUTE);
  await world.travel(76_000);
  await expect(page.getByText(/pode estar atrasada/)).toBeVisible();
  await page.unroute("**/day");
  await world.travel(MINUTE);
  await expect(page.getByText(/pode estar atrasada/)).toHaveCount(0);
  await expect(region(page, "Falta confirmar também")).toContainText("10h06");
});

test("abrir o celular sem internet mostra como tentar de novo", async ({ world }) => {
  const { lucia } = await world.family();
  await lucia.medication();
  const page = await world.open(await lucia.phone());
  await page.route("**/care/**", (route) => route.abort());
  await page.reload();
  await expect(alert(page)).toContainText("Confira a internet");
  await page.unroute("**/care/**");
  await button(page, "Tentar de novo").click();
  await expect(button(page, "Já tomei")).toBeVisible();
});

test("a família sem internet vê o erro e não perde o que estava na tela", async ({ world }) => {
  const { ana, lucia } = await world.family();
  await lucia.medication({ times: ["08:00"] });
  const page = await world.open(ana);
  await settled(page);
  await page.context().setOffline(true);
  await button(page, "Já tomou: Losartana, 8h").click();
  await expect(alert(page)).toContainText("Verifique a internet");
  await expect(region(page, "Hoje")).toContainText("Não confirmado");
  await expect(page.getByText(/Confirmado por/)).toHaveCount(0);
  await page.context().setOffline(false);
  await button(page, "Já tomou: Losartana, 8h").click();
  await expect(region(page, "Hoje")).toContainText("Confirmado por você");
});

test("erro ao salvar um remédio mantém o que foi digitado", async ({ world }) => {
  const { ana } = await world.family();
  const page = await world.open(ana, { path: "/family/medications" });
  await button(page, "Adicionar remédio").click();
  await page.getByLabel("Nome", { exact: true }).fill("Losartana");
  await page.getByLabel(/^Quanto tomar/).fill("1 comprimido");
  await page.getByLabel("Horário 1", { exact: true }).fill("10:00");
  await button(page, "Conferir e salvar").click();
  await page.context().setOffline(true);
  await button(page, "Salvar remédio").click();
  await expect(alert(page)).toContainText("Verifique a internet");
  await button(page, "Voltar e corrigir").click();
  await expect(page.getByLabel("Nome", { exact: true })).toHaveValue("Losartana");
  await expect(page.getByLabel("Horário 1", { exact: true })).toHaveValue("10:00");
});
