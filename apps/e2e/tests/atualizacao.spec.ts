import type { Page } from "@playwright/test";
import { button, link, logIn, readCode } from "./support/screens";
import { expect, test } from "./support/test";
import { type Account, HOUR, MINUTE, settled, WEB_URL } from "./support/world";

const NEW_VERSION = "Tem versão nova.";

const publish = (page: Page) => page.route("**/version", (route) => route.fulfill({ json: { version: "outra" } }));

function countLoads(page: Page) {
  const loads = { total: 0 };
  page.on("load", () => (loads.total += 1));
  return loads;
}

const comeBack = (page: Page) => page.evaluate(() => void document.dispatchEvent(new Event("visibilitychange")));

async function comeBackAndCheck(page: Page) {
  const checked = page.waitForResponse("**/version");
  await comeBack(page);
  await checked;
}

test("o endereço da versão e o service worker não ficam guardados", async () => {
  const version = await fetch(`${WEB_URL}/version`);
  expect(version.headers.get("cache-control")).toContain("no-store");
  expect((await version.json()) as object).toEqual({ version: expect.stringMatching(/^[0-9a-f-]{36}$/) });
  const worker = await fetch(`${WEB_URL}/sw.js`);
  expect(worker.headers.get("content-type")).toContain("javascript");
  expect(worker.headers.get("cache-control")).toBe("no-cache");
});

test("na volta do segundo plano passa para a versão nova uma vez só, sem laço", async ({ world }) => {
  const { lucia } = await world.family();
  const page = await world.open(await lucia.phone());
  await settled(page);
  const loads = countLoads(page);
  await comeBackAndCheck(page);
  expect(loads.total).toBe(0);

  await publish(page);
  await comeBack(page);
  await expect.poll(() => loads.total).toBe(1);
  await settled(page);
  for (let times = 0; times < 4; times += 1) await comeBackAndCheck(page);
  await world.travel(5 * MINUTE);
  await expect(page.getByText(NEW_VERSION)).toBeVisible();
  expect(loads.total).toBe(1);

  await button(page, "Atualizar").click();
  await expect.poll(() => loads.total).toBe(2);
});

test("com o aplicativo aberto há horas, a versão nova chega sozinha", async ({ world }) => {
  const { lucia } = await world.family();
  const page = await world.open(await lucia.phone());
  await settled(page);
  const loads = countLoads(page);
  await publish(page);
  await world.travel(HOUR + MINUTE);
  await expect.poll(() => loads.total).toBe(1);
});

test("a versão nova espera o formulário terminar", async ({ world }) => {
  const { ana } = await world.family();
  const page = await world.open(ana, { path: "/family/medications" });
  await page.getByRole("button", { name: /remédio/i }).first().click();
  await page.getByLabel("Nome", { exact: true }).fill("Losartana");
  const loads = countLoads(page);
  await publish(page);
  await comeBackAndCheck(page);
  await expect(page.getByText(NEW_VERSION)).toBeVisible();
  await world.travel(2 * HOUR);
  await button(page, "Atualizar").click();
  await expect(page.getByText(/^Primeiro termine o que está fazendo/)).toBeVisible();
  await expect(page.getByLabel("Nome", { exact: true })).toHaveValue("Losartana");
  expect(loads.total).toBe(0);

  await button(page, "Cancelar").click();
  await comeBack(page);
  await expect.poll(() => loads.total).toBe(1);
});

test("a versão nova não apaga o código de conexão", async ({ world }) => {
  const { ana } = await world.family();
  const page = await world.open(ana, { path: "/family/device" });
  await button(page, "Criar código").click();
  const code = await readCode(page);
  const loads = countLoads(page);
  await publish(page);
  await comeBackAndCheck(page);
  await expect(page.getByText(NEW_VERSION)).toBeVisible();
  await world.travel(3 * MINUTE);
  expect(await readCode(page)).toBe(code);
  expect(loads.total).toBe(0);
});

test("a versão nova não interrompe uma dose sendo salva", async ({ world }) => {
  const { ana, lucia } = await world.family();
  await lucia.medication();
  const page = await world.open(await lucia.phone());
  let answer = () => {};
  const answered = new Promise<void>((resolve) => (answer = resolve));
  await page.route("**/doses/confirm", async (route) => {
    await answered;
    await route.continue();
  });
  const loads = countLoads(page);
  await publish(page);
  await button(page, "Já tomei").click();
  await expect(button(page, "Salvando...")).toBeVisible();
  await comeBackAndCheck(page);
  await expect(page.getByText(NEW_VERSION)).toBeVisible();
  expect(loads.total).toBe(0);
  answer();
  await expect(page.getByRole("heading", { name: "Tudo certo!" })).toBeVisible();
  expect((await ana.day(lucia)).doses[0]?.status).toBe("confirmed");
  await world.travel(MINUTE);
  await expect(page.getByRole("heading", { name: "Tudo certo!" })).toHaveCount(0);
  await world.travel(MINUTE);
  await expect.poll(() => loads.total).toBe(1);
});

async function openWithoutFile(page: Page, account: Account, isMissing: () => boolean) {
  await page.route("**/_next/static/chunks/app/**/profile/page-*.js", (route) =>
    isMissing() ? route.fulfill({ status: 404, body: "x" }) : route.continue(),
  );
  await logIn(page, account.email, account.password);
  await link(page, "Perfil").click();
}

test("arquivo antigo que sumiu recarrega uma vez e abre a tela", async ({ world }) => {
  const ana = await world.account("Ana");
  const page = await world.open(null, { path: "/login" });
  const loads = countLoads(page);
  await openWithoutFile(page, ana, () => !page.url().endsWith("/profile"));
  await expect(page.getByText(ana.email)).toBeVisible();
  await expect(page).toHaveURL("/profile");
  expect(loads.total).toBe(1);
});

test("página que abre sem um dos arquivos se recupera sozinha", async ({ world }) => {
  const ana = await world.account("Ana");
  const page = await world.open(ana);
  const loads = countLoads(page);
  await page.route("**/_next/static/chunks/app/**/profile/page-*.js", (route) =>
    loads.total === 0 ? route.fulfill({ status: 404, body: "x" }) : route.continue(),
  );
  await page.goto("/profile");
  await expect(page.getByText(ana.email)).toHaveCount(0);
  await world.travel(MINUTE);
  await expect(page.getByText(ana.email)).toBeVisible();
  expect(loads.total).toBe(2);
});

test("arquivo que continua faltando não recarrega em laço", async ({ world }) => {
  const ana = await world.account("Ana");
  const page = await world.open(null, { path: "/login" });
  const loads = countLoads(page);
  await openWithoutFile(page, ana, () => true);
  await expect.poll(() => loads.total).toBe(1);
  for (let times = 0; times < 3; times += 1) await world.travel(MINUTE);
  expect(loads.total).toBe(1);
});

test("se já recarregou há pouco, a tela de erro oferece uma saída", async ({ world }) => {
  const ana = await world.account("Ana");
  const page = await world.open(null, { path: "/login" });
  const loads = countLoads(page);
  await page.evaluate(() => sessionStorage.setItem("seniorease:reloaded:missing-file", String(Date.now())));
  await openWithoutFile(page, ana, () => true);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Esta tela não abriu direito");
  await expect(button(page, "Tentar de novo")).toBeVisible();
  await link(page, "Ir para o início").click();
  await expect(page).toHaveURL("/family");
  expect(loads.total).toBe(0);
});
