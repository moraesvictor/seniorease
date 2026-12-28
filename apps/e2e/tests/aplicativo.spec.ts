import { button, link, region } from "./support/screens";
import { expect, test } from "./support/test";
import { MINUTE, settled } from "./support/world";

const READY = { type: "alarm-status", ready: true, problems: [] };
const MISSING = { type: "alarm-status", ready: false, problems: ["exact", "volume"] };

test("ao conectar, o aplicativo recebe o acesso do celular; ao desconectar, é avisado", async ({ world }) => {
  const { ana, lucia } = await world.family();
  await lucia.medication();
  const phone = await world.open(null, { path: `/pair#${await lucia.pairingCode()}`, inApp: true });
  await expect(button(phone, "Sim, conectar")).toBeVisible();
  expect(world.sentToApp(phone)).toEqual([]);
  await button(phone, "Sim, conectar").click();
  await expect(button(phone, "Já tomei")).toBeVisible();
  const token = await phone.evaluate(() => localStorage.getItem("seniorease:token"));
  const session = { type: "session", access: "device", token, personId: lucia.id };
  expect(world.sentToApp(phone)).toEqual([session]);
  await phone.reload();
  await expect(button(phone, "Já tomei")).toBeVisible();
  expect(world.sentToApp(phone)).toEqual([session, session]);

  const [device] = await ana.ok<{ id: string }[]>("GET", `${lucia.path}/devices`);
  await ana.ok("DELETE", `${lucia.path}/devices/${device!.id}`);
  await button(phone, "Já tomei").click();
  await expect(phone.getByRole("heading", { name: "Este celular precisa ser conectado de novo" })).toBeVisible();
  expect(world.sentToApp(phone).slice(2)).toEqual([{ type: "session", access: null }]);
});

test("a conta da família nunca manda o acesso para o aplicativo", async ({ world }) => {
  const { ana } = await world.family();
  const page = await world.open(ana, { inApp: true });
  await settled(page);
  await link(page, "Ajustes").click();
  await expect(page.getByRole("heading", { name: "Painel de Personalização" })).toBeVisible();
  await expect(region(page, "Alarme")).toHaveCount(0);
  await button(page, "Sair").click();
  await expect(page).toHaveURL("/login");
  expect(world.sentToApp(page)).toEqual([
    { type: "session", access: "account" },
    { type: "session", access: null },
  ]);
  expect(JSON.stringify(world.sentToApp(page))).not.toContain(ana.token);
  await expect(page.getByText(/^Se você entra com o Google, abra o SeniorEase no navegador/)).toBeVisible();
  await expect(button(page, "Continuar com o Google")).toHaveCount(0);
});

test("o dia que muda avisa o aplicativo, e o aplicativo atualiza a tela", async ({ world }) => {
  const { ana, lucia } = await world.family();
  await lucia.medication({ times: ["09:30", "10:00"] });
  const session = await lucia.phone();
  const phone = await world.open(session, { inApp: true });
  const changes = () => world.sentToApp(phone).filter(({ type }) => type === "doses-changed").length;
  await button(phone, "Já tomei o das 9h30").click();
  await expect(phone.getByRole("heading", { name: "Tudo certo!" })).toBeVisible();
  await expect.poll(changes).toBe(1);

  await world.travel(MINUTE);
  await expect(button(phone, "Já tomei")).toBeVisible();
  expect(changes()).toBe(1);
  await button(phone, "Lembrar daqui a pouco").click();
  await expect.poll(changes).toBe(2);

  const [, ten] = (await ana.day(lucia)).doses;
  await session.dose("confirm", lucia, ten!);
  await world.sendFromApp(phone, { type: "doses-changed" });
  await expect(phone.getByRole("heading", { name: "Nenhum remédio para confirmar agora" })).toBeVisible();
});

test("o estado do alarme aparece em Ajustes, e em Hoje só quando há problema", async ({ world }) => {
  const { lucia } = await world.family();
  await lucia.medication();
  const phone = await world.open(await lucia.phone(), { inApp: true });
  const notice = region(phone, "O alarme pode não tocar");
  await expect(button(phone, "Já tomei")).toBeVisible();
  await world.sendFromApp(phone, READY);
  await expect(notice).toHaveCount(0);
  await link(phone, "Ajustes").click();
  await expect(region(phone, "Alarme")).toContainText("Tudo certo. O alarme está pronto para tocar.");
  await world.sendFromApp(phone, MISSING);
  await expect(region(phone, "Alarme").getByRole("listitem")).toHaveText([
    "Deixar o alarme tocar na hora certa.",
    "Aumentar o volume do alarme.",
  ]);
  await link(phone, "Voltar para Hoje").click();
  await expect(notice).toBeVisible();
  const take = (await button(phone, "Já tomei").boundingBox())!;
  expect((await notice.boundingBox())!.y).toBeGreaterThan(take.y + take.height);
  await notice.getByRole("button", { name: "Ajustes do alarme" }).click();
  expect(world.sentToApp(phone).at(-1)).toEqual({ type: "open-alarm-settings" });
  await world.sendFromApp(phone, READY);
  await expect(notice).toHaveCount(0);
});

test("no navegador comum nada do aplicativo aparece", async ({ world }) => {
  const { lucia } = await world.family();
  await lucia.medication();
  const phone = await world.open(await lucia.phone());
  await expect(button(phone, "Já tomei")).toBeVisible();
  await world.sendFromApp(phone, MISSING);
  await expect(phone.getByText(/O alarme pode não tocar/)).toHaveCount(0);
  await link(phone, "Ajustes").click();
  await expect(phone.getByRole("heading", { name: "Tamanho da fonte" })).toBeVisible();
  await expect(region(phone, "Alarme")).toHaveCount(0);
  const login = await world.open(null, { path: "/login" });
  await expect(button(login, "Continuar com o Google")).toBeVisible();
});
