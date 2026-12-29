import type { Page } from "@playwright/test";
import { DEFAULT_ACCESSIBILITY_SETTINGS } from "@seniorease/domain";
import { button, chosenTimes, link, logIn, readCode } from "./support/screens";
import { expect, test } from "./support/test";
import { type Account, API_URL, HOUR, MINUTE, settled, WEB_URL } from "./support/world";

const NEW_VERSION = "Tem versão nova.";

const publish = (page: Page) => page.route("**/version", (route) => route.fulfill({ json: { version: "outra" } }));

function countLoads(page: Page) {
  const loads = { total: 0 };
  page.on("load", () => (loads.total += 1));
  return loads;
}

const blockAutomaticReload = (page: Page) =>
  page.evaluate(() => sessionStorage.setItem("seniorease:reloaded:new-version", String(Date.now())));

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

test("com a API fora do ar mantém a tela e recarrega quando ela volta", async ({ world }) => {
  const { lucia } = await world.family();
  await lucia.medication();
  const page = await world.open(await lucia.phone());
  await expect(button(page, "Já tomei")).toBeVisible();
  const loads = countLoads(page);
  await publish(page);
  await page.route(`${API_URL}/**`, (route) => route.abort());
  const refused = page.waitForEvent("requestfailed", (request) => request.url() === `${API_URL}/care/me`);
  await comeBack(page);
  await refused;
  await world.travel(3 * MINUTE);
  await expect(button(page, "Já tomei")).toBeVisible();
  await expect(page.getByText(NEW_VERSION)).toHaveCount(0);
  expect(loads.total).toBe(0);

  await page.unroute(`${API_URL}/**`);
  await world.travel(2 * MINUTE);
  await expect.poll(() => loads.total).toBe(1);
  await expect(button(page, "Já tomei")).toBeVisible();
});

for (const path of ["/family/activities", "/family/network"]) {
  test(`em ${path}, tocar na tela sem escrever não impede de atualizar`, async ({ world }) => {
    const { ana } = await world.family();
    const page = await world.open(ana, { path });
    await expect(page.locator("form")).toHaveCount(1);
    await blockAutomaticReload(page);
    await page.locator("main h1").click();
    const loads = countLoads(page);
    await publish(page);
    await comeBackAndCheck(page);
    await button(page, "Atualizar").click();
    await expect.poll(() => loads.total).toBe(1);
  });
}

test("logo depois de criar uma atividade dá para atualizar", async ({ world }) => {
  const { ana } = await world.family();
  const page = await world.open(ana, { path: "/family/activities" });
  await page.getByLabel("Título").fill("Caminhar");
  await page.getByLabel("Passo 1").fill("Sair");
  await blockAutomaticReload(page);
  const loads = countLoads(page);
  await publish(page);
  await comeBackAndCheck(page);
  await button(page, "Atualizar").click();
  await expect(page.getByText(/^Primeiro termine o que está fazendo/)).toBeVisible();
  await button(page, "Criar atividade").click();
  await expect(page.getByText("Atividade criada.")).toBeVisible();
  await button(page, "Atualizar").click();
  await expect.poll(() => loads.total).toBe(1);
});

test("horário escolhido por leitor de tela e correção depois da revisão não se perdem", async ({ world }) => {
  const { ana, lucia } = await world.family();
  await lucia.medication({ times: ["08:20"] });
  const page = await world.open(ana, { path: "/family/medications" });
  await button(page, "Mudar Losartana").evaluate((element: HTMLElement) => element.click());
  await button(page, "14h").evaluate((element: HTMLElement) => element.click());
  await expect(chosenTimes(page)).toHaveCount(2);
  const loads = countLoads(page);
  await publish(page);
  await comeBackAndCheck(page);
  await world.travel(2 * HOUR);
  await expect(chosenTimes(page)).toHaveCount(2);

  await button(page, "Conferir e salvar").click();
  await button(page, "Voltar e corrigir").click();
  await comeBackAndCheck(page);
  await world.travel(2 * HOUR);
  await expect(chosenTimes(page)).toHaveCount(2);
  expect(loads.total).toBe(0);
});

test("a mensagem Tudo certo aparece sem o aviso de versão", async ({ world }) => {
  const { lucia } = await world.family();
  await lucia.medication();
  const page = await world.open(await lucia.phone());
  await expect(button(page, "Já tomei")).toBeVisible();
  await blockAutomaticReload(page);
  await publish(page);
  await comeBackAndCheck(page);
  await expect(page.getByText(NEW_VERSION)).toBeVisible();
  await button(page, "Já tomei").click();
  await expect(page.getByRole("heading", { name: "Tudo certo!" })).toBeVisible();
  await comeBackAndCheck(page);
  await expect(page.getByText(NEW_VERSION)).toBeHidden();
  await world.travel(MINUTE);
  await expect(page.getByRole("heading", { name: "Tudo certo!" })).toHaveCount(0);
  await expect(page.getByText(NEW_VERSION)).toBeVisible();
});

const LETTERS = {
  normal: { fontScale: "medium", spacingScale: "comfortable" },
  máxima: { fontScale: "extra-large", spacingScale: "spacious" },
};

for (const [letter, settings] of Object.entries(LETTERS)) {
  test(`em 320 px, letra ${letter}, o aviso não cobre Já tomei nem toma a tela`, async ({ world }) => {
    const { ana, lucia } = await world.family();
    await lucia.medication();
    const phone = await lucia.phone();
    await phone.ok("PATCH", "/profile/settings", { ...DEFAULT_ACCESSIBILITY_SETTINGS, ...settings });
    await ana.ok("PATCH", "/profile/settings", { ...DEFAULT_ACCESSIBILITY_SETTINGS, ...settings });
    const viewport = { width: 320, height: 568 };

    const page = await world.open(phone, { viewport });
    await expect(button(page, "Já tomei")).toBeVisible();
    await settled(page);
    await blockAutomaticReload(page);
    const place = () => button(page, "Já tomei").evaluate((element) => element.getBoundingClientRect().top + window.scrollY);
    const before = await place();
    await publish(page);
    await comeBackAndCheck(page);
    await expect(page.getByText(NEW_VERSION)).toBeVisible();
    expect(await place()).toBe(before);
    const [take, notice] = [await button(page, "Já tomei").boundingBox(), await page.locator(".se-update").boundingBox()];
    expect(notice!.y).toBeGreaterThanOrEqual(take!.y + take!.height);

    const family = await world.open(ana, { viewport, path: "/family/activities" });
    await family.getByLabel("Título").fill("Caminhar");
    await publish(family);
    await comeBackAndCheck(family);
    await button(family, "Atualizar").click();
    await expect(family.getByText(/^Primeiro termine o que está fazendo/)).toBeVisible();
    const refusal = await family.locator(".se-update").boundingBox();
    expect(refusal!.height / viewport.height).toBeLessThan(0.4);
  });
}

test("depois de conectar o celular, a recarga continua mostrando o cadastro pronto", async ({ world }) => {
  const ana = await world.account("Ana");
  const page = await world.open(ana, { path: "/family/new-person" });
  await page.getByLabel("Nome da pessoa").fill("Lúcia");
  await page.getByLabel(/^Você é o quê/).fill("filha");
  await page.getByRole("checkbox").check();
  await button(page, "Cadastrar e conectar o celular").click();
  const code = await readCode(page);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Cadastro de Lúcia pronto" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Conectar o celular de Lúcia" })).toBeVisible();
  await button(page, "Criar código").click();
  const next = await readCode(page);
  expect(next).not.toBe(code);

  const phone = await world.open(null, { path: `/pair#${next}` });
  await button(phone, "Sim, conectar").click();
  await expect(phone).toHaveURL("/today");
  await world.travel(15_000);
  await expect(page.getByRole("heading", { name: "Celular conectado" })).toBeVisible();
  const loads = countLoads(page);
  await publish(page);
  await comeBack(page);
  await expect.poll(() => loads.total).toBe(1);
  await expect(page.getByRole("heading", { name: "Cadastro de Lúcia pronto" })).toBeVisible();
  await expect(page.getByText("O celular já mostra o dia de Lúcia.")).toBeVisible();

  await link(page, "Ver o dia").click();
  await expect(page).toHaveURL("/family");
  await page.goto("/family/new-person");
  await expect(page.getByLabel("Nome da pessoa")).toHaveValue("");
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
