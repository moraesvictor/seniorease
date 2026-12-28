import type { Page } from "@playwright/test";
import { button, link, region } from "./support/screens";
import { expect, test } from "./support/test";
import { MINUTE, Session, settled } from "./support/world";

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

test("dentro do aplicativo não há convite nem guia para instalar", async ({ world }) => {
  const { ana, lucia } = await world.family();
  const install = /instalar|instale/i;
  const visits = [
    { session: null, paths: ["/", "/login"] },
    { session: await lucia.phone(), paths: ["/today", "/dashboard"] },
    { session: ana, paths: ["/family", "/dashboard", "/profile"] },
  ];
  for (const { session, paths } of visits) {
    const page = await world.open(session, { path: paths[0], inApp: true });
    for (const path of paths) {
      await page.goto(path);
      await settled(page);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await expect(page.getByText(install)).toHaveCount(0);
    }
    await page.goto("/install");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("O SeniorEase já está instalado");
    await expect(link(page, "Continuar")).toBeVisible();
  }
  const phone = await world.open(null, {
    path: `/pair#${await lucia.pairingCode()}`,
    userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148",
    inApp: true,
  });
  await expect(button(phone, "Sim, conectar")).toBeVisible();
});

test("dentro do aplicativo o site não guarda a tela sem internet, e a versão nova chega sozinha", async ({ world }) => {
  const { lucia } = await world.family();
  const worker = (page: Page) =>
    page.evaluate(async () => ({
      registered: (await navigator.serviceWorker.getRegistrations()).length,
      saved: (await caches.keys()).length,
    }));
  const browser = await world.open(await lucia.phone());
  await expect.poll(() => worker(browser)).toEqual({ registered: 1, saved: 1 });

  const session = await lucia.phone();
  const phone = await world.open(session, { inApp: true });
  await settled(phone);
  let loads = 0;
  phone.on("load", () => (loads += 1));
  await phone.route("**/version", (route) => route.fulfill({ json: { version: "outra" } }));
  await phone.evaluate(() => void document.dispatchEvent(new Event("visibilitychange")));
  await expect.poll(() => loads).toBe(1);
  await expect(phone.getByRole("heading", { level: 1, name: "Hoje" })).toBeVisible();
  const sent = { type: "session", access: "device", token: session.token, personId: lucia.id };
  await expect.poll(() => world.sentToApp(phone)).toEqual([sent, sent]);
  expect(await worker(phone)).toEqual({ registered: 0, saved: 0 });
});

test("a conexão repetida entrega ao aplicativo só o acesso que vale", async ({ world }) => {
  const { ana, lucia } = await world.family();
  await lucia.medication();
  const code = await lucia.pairingCode();
  const phone = await world.open(null, { path: `/pair#${code}`, inApp: true });
  await expect(button(phone, "Sim, conectar")).toBeVisible();
  let attempts = 0;
  let sent: unknown;
  await phone.route("**/devices/pair", async (route) => {
    sent = route.request().postDataJSON();
    if (attempts++ > 0) return route.fallback();
    await route.fetch();
    await route.abort();
  });
  await button(phone, "Sim, conectar").click();
  await expect(phone.locator("main").getByRole("alert")).toBeVisible();
  expect(world.sentToApp(phone)).toEqual([]);
  await button(phone, "Sim, conectar").click();
  await expect(button(phone, "Já tomei")).toBeVisible();
  const [message, ...others] = world.sentToApp(phone);
  expect(message).toMatchObject({ type: "session", access: "device", personId: lucia.id });
  expect(others).toEqual([]);

  const app = new Session(world, message!.token!, "device");
  expect((await app.alarms(lucia)).status).toBe(200);
  expect(await ana.ok<unknown[]>("GET", `${lucia.path}/devices`)).toHaveLength(1);
  const visitor = new Session(world, null, "device");
  expect((await visitor.send("POST", "/care/devices/pair", sent)).status).toBe(400);
  expect((await app.alarms(lucia)).status).toBe(200);
});

test("o aviso do alarme que empurra a tela segura os botões por um instante", async ({ world }) => {
  const { ana, lucia } = await world.family();
  await lucia.activity("Caminhar", ["Calçar o tênis", "Dar uma volta"]);
  const phone = await world.open(await lucia.phone(), { inApp: true });
  const step = button(phone, "Concluir esta etapa");
  await expect(step).toBeEnabled();
  const before = (await step.boundingBox())!.y;
  await world.sendFromApp(phone, MISSING);
  await expect(region(phone, "O alarme pode não tocar")).toBeVisible();
  expect((await step.boundingBox())!.y).toBeGreaterThan(before);
  await step.dispatchEvent("click");
  const steps = async () => (await ana.ok<{ steps: { completedAt: string | null }[] }[]>("GET", `${lucia.path}/tasks`))[0]!.steps;
  await expect(step).toHaveAttribute("aria-disabled", "false");
  expect((await steps()).map(({ completedAt }) => completedAt)).toEqual([null, null]);
  await step.click();
  await expect(phone.getByText("Dar uma volta")).toBeVisible();
});
