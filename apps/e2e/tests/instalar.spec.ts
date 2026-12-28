import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import jsQR from "jsqr";
import { PNG } from "pngjs";
import { button, link } from "./support/screens";
import { expect, test } from "./support/test";
import { DESKTOP, settled, WEB_URL, type World } from "./support/world";

const ANDROID = "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko)";
const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)";
const CHROME = `${ANDROID} Chrome/140.0.0.0 Mobile Safari/537.36`;
const SAFARI = `${IPHONE} Version/26.0 Mobile/15E148 Safari/604.1`;
const IPAD = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15";

const heading = (page: Page, name: string) => page.getByRole("heading", { name, exact: true });

function offerEarly() {
  const offer = () => {
    if (!document.head || !("seniorEaseInstall" in window)) return;
    observer.disconnect();
    const event = Object.assign(new Event("beforeinstallprompt", { cancelable: true }), {
      prompt: () => Promise.resolve(),
      userChoice: Promise.resolve({ outcome: "accepted" }),
    });
    window.dispatchEvent(event);
  };
  const observer = new MutationObserver(offer);
  observer.observe(document, { childList: true, subtree: true });
}

const fromIcon = () => Object.defineProperty(window.navigator, "standalone", { value: true });
const withTouch = () => Object.defineProperty(window.navigator, "maxTouchPoints", { value: 5 });

const cases = [
  { name: "Android com botão", userAgent: CHROME, prepare: offerEarly, title: "Instalar no celular", button: "Instalar" },
  { name: "Android sem botão", userAgent: CHROME, title: "Passo a passo no Android" },
  { name: "outro navegador no Android", userAgent: `${ANDROID} SamsungBrowser/28.0 Chrome/130.0.0.0 Mobile Safari/537.36`, title: "Passo a passo no Android" },
  { name: "iPhone no Safari", userAgent: SAFARI, title: "Passo a passo no iPhone" },
  { name: "iPhone no Chrome", userAgent: `${IPHONE} CriOS/140.0.0.0 Mobile/15E148 Safari/604.1`, title: "Passo a passo no iPhone" },
  { name: "iPad que se apresenta como Mac", userAgent: IPAD, prepare: withTouch, title: "Passo a passo no iPad" },
  { name: "dentro do WhatsApp", userAgent: `${IPHONE} Mobile/15E148 WhatsApp/25.1`, title: "Abra no navegador primeiro" },
  { name: "computador", viewport: DESKTOP, title: "A instalação é feita no celular" },
  { name: "aberto pelo ícone", userAgent: SAFARI, prepare: fromIcon, title: "O SeniorEase já está instalado" },
];

async function expectAccessible(page: Page) {
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
  expect.soft(violations.map(({ id, nodes }) => `${id}: ${nodes.map(({ target }) => target).join(" | ")}`)).toEqual([]);
  const layout = await page.evaluate(() => ({
    overflow: document.documentElement.scrollWidth - window.innerWidth,
    small: [...document.querySelectorAll<HTMLElement>("main button, main a")]
      .filter((element) => element.getBoundingClientRect().height < 47.5)
      .map((element) => element.textContent),
  }));
  expect.soft(layout).toEqual({ overflow: 0, small: [] });
}

async function enlarge(page: Page) {
  await page.evaluate(() =>
    localStorage.setItem(
      "seniorease:accessibility-settings",
      JSON.stringify({ fontScale: "extra-large", contrastLevel: "maximum", spacingScale: "spacious", interfaceMode: "basic" }),
    ),
  );
  await page.setViewportSize({ width: 320, height: 640 });
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-contrast", "maximum");
}

for (const { name, title, button: action, ...options } of cases) {
  test(`tela de instalar: ${name}`, async ({ world }) => {
    const page = await world.open(null, { ...options, path: "/install" });
    const check = async () => {
      await settled(page);
      await expect(heading(page, title)).toBeVisible();
      await expect(button(page, "Instalar")).toHaveCount(action ? 1 : 0);
      await expectAccessible(page);
    };
    await check();
    await enlarge(page);
    await check();
  });
}

test("instalar pelo botão mostra onde achar o ícone e encerra os convites", async ({ world }) => {
  const page = await world.open(null, { userAgent: CHROME, prepare: offerEarly });
  await link(page, "Ver como instalar").click();
  await button(page, "Instalar").click();
  await expect(heading(page, "O celular está instalando")).toBeVisible();
  await page.evaluate(() => window.dispatchEvent(new Event("appinstalled")));
  await expect(heading(page, "SeniorEase instalado")).toBeVisible();
  await link(page, "Voltar ao início").click();
  await expect(link(page, /^Idoso/)).toBeVisible();
  await expect(link(page, "Ver como instalar")).toHaveCount(0);
});

test("o QR code do computador abre a mesma tela", async ({ world }) => {
  const page = await world.open(null, { path: "/install", viewport: DESKTOP });
  const { data, width, height } = PNG.sync.read(await page.locator(".ins-qr svg").screenshot());
  expect(jsQR(new Uint8ClampedArray(data), width, height)?.data).toBe(`${WEB_URL}/install`);
});

test("o convite da primeira tela pode ser dispensado e não volta", async ({ world }) => {
  const page = await world.open(null, { userAgent: CHROME });
  await button(page, "Agora não").click();
  await expect(link(page, "Ver como instalar")).toHaveCount(0);
  await page.reload();
  await expect(link(page, /^Idoso/)).toBeVisible();
  await expect(link(page, "Ver como instalar")).toHaveCount(0);
});

async function phoneOf(world: World, prepare?: () => void) {
  const { lucia } = await world.family();
  await lucia.medication();
  return world.open(await lucia.phone(), { userAgent: SAFARI, prepare });
}

test("no celular do idoso, instalar aparece só nos Ajustes", async ({ world }) => {
  const page = await phoneOf(world);
  await expect(button(page, "Já tomei")).toBeVisible();
  await expect(page.getByText(/instalar/i)).toHaveCount(0);
  await link(page, "Ajustes").click();
  await link(page, "Ver como instalar").click();
  await expect(page.getByText(/já está conectado aqui no navegador/)).toBeVisible();
  await link(page, "Voltar para Ajustes").click();
  await expect(page).toHaveURL("/dashboard");
});

test("quem abriu pelo ícone não vê convite nos Ajustes", async ({ world }) => {
  const page = await phoneOf(world, fromIcon);
  await link(page, "Ajustes").click();
  await expect(heading(page, "Sobre este celular")).toBeVisible();
  await expect(link(page, "Ver como instalar")).toHaveCount(0);
});

test("no iPhone, o aviso vem antes de o código ser usado", async ({ world }) => {
  const { ana, lucia } = await world.family();
  const code = await lucia.pairingCode();
  const browser = await world.open(null, { userAgent: SAFARI, path: `/pair#${code}` });
  await expect(heading(browser, "Instale o SeniorEase antes de conectar")).toBeVisible();
  await expectAccessible(browser);
  await enlarge(browser);
  await expect(heading(browser, "Instale o SeniorEase antes de conectar")).toBeVisible();
  await expectAccessible(browser);
  await link(browser, "Instalar primeiro").click();
  await expect(heading(browser, "Se este iPhone é do idoso")).toBeVisible();
  expect(await ana.ok("GET", `${lucia.path}/devices`)).toEqual([]);

  const icon = await world.open(null, { userAgent: SAFARI, prepare: fromIcon });
  await link(icon, /^Idoso/).click();
  await icon.getByLabel("Código de 8 letras e números").fill(code);
  await button(icon, "Continuar").click();
  await button(icon, "Sim, conectar").click();
  await expect(icon).toHaveURL("/today");
});

test("no iPhone, dá para continuar no navegador com o QR code", async ({ world }) => {
  const { lucia } = await world.family();
  const page = await world.open(null, { userAgent: SAFARI, path: `/pair#${await lucia.pairingCode()}` });
  await button(page, "Continuar no navegador").click();
  await button(page, "Sim, conectar").click();
  await expect(page).toHaveURL("/today");
});
