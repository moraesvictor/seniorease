import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { button, link } from "./support/screens";
import { expect, test } from "./support/test";
import { settled } from "./support/world";

const OFFLINE = "Sem internet agora";
const FILES = ["/fonts/atkinson-hyperlegible-next.woff2", "/offline.html", "/offline.js"];

const ready = (page: Page) =>
  page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller) {
      await new Promise((resolve) => navigator.serviceWorker.addEventListener("controllerchange", resolve, { once: true }));
    }
  });

test("sem internet aparece uma tela própria e dá para voltar ao mesmo lugar", async ({ page, context }) => {
  await page.goto("/pair");
  await ready(page);
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(OFFLINE);
  await button(page, "Tentar de novo").click();
  await expect(page.getByText("Ainda não deu certo.")).toBeVisible();
  await page.goto("/open");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(OFFLINE);
  await page.goto("/pair");
  await context.setOffline(false);
  await expect(page.getByLabel("Código de 8 letras e números")).toBeVisible();
  await expect(page).toHaveURL("/pair");
});

test("a tela sem internet respeita letra e contraste e é acessível", async ({ world }) => {
  const page = await world.open(null, { viewport: { width: 320, height: 640 } });
  await ready(page);
  await page.evaluate(() =>
    localStorage.setItem(
      "seniorease:accessibility-settings",
      JSON.stringify({ fontScale: "extra-large", contrastLevel: "maximum", spacingScale: "spacious" }),
    ),
  );
  await page.context().setOffline(true);
  await page.reload();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(OFFLINE);
  const look = await page.evaluate(() => ({
    size: getComputedStyle(document.documentElement).fontSize,
    background: getComputedStyle(document.documentElement).backgroundColor,
    overflow: document.documentElement.scrollWidth - window.innerWidth,
    font: [...document.fonts].some(({ status }) => status === "loaded"),
  }));
  expect(look).toEqual({ size: "36px", background: "rgb(0, 0, 0)", overflow: 0, font: true });
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map(({ id }) => id)).toEqual([]);
});

test("servidor acordando não é falta de internet", async ({ world }) => {
  const page = await world.open(null);
  await ready(page);
  await page.context().route("**/login", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 8_000));
    await route.continue();
  });
  const startedAt = Date.now();
  await page.goto("/login");
  expect(Date.now() - startedAt).toBeGreaterThan(7_500);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Entrar no SeniorEase");
});

test("nada da pessoa fica guardado no aparelho para uso sem internet", async ({ world }) => {
  const { ana, lucia } = await world.family();
  await lucia.medication();
  for (const session of [ana, await lucia.phone()]) {
    const page = await world.open(session);
    await settled(page);
    await ready(page);
    await page.reload();
    await settled(page);
    await link(page, "Ajustes").click();
    await expect(page).toHaveURL("/dashboard");
    const saved = await page.evaluate(async () => {
      const found = [];
      for (const name of await caches.keys()) {
        const cache = await caches.open(name);
        for (const request of await cache.keys()) {
          const text = await (await cache.match(request))!.text();
          found.push({ name, path: new URL(request.url).pathname, text });
        }
      }
      return found;
    });
    expect(saved.map(({ path }) => path).sort()).toEqual(FILES);
    expect(new Set(saved.map(({ name }) => name)).size).toBe(1);
    const everything = saved.map(({ text }) => text).join("");
    for (const secret of [session.token!, "Losartana", "Lúcia", ana.email]) expect(everything).not.toContain(secret);
  }
});

test("a versão nova apaga o que a anterior guardou", async ({ world }) => {
  const page = await world.open(null);
  await ready(page);
  await page.evaluate(async () => {
    await caches.open("seniorease-offline-antiga");
    await navigator.serviceWorker.register("/sw.js?v=nova", { updateViaCache: "none" });
  });
  await expect.poll(() => page.evaluate(() => caches.keys())).toEqual(["seniorease-offline-nova"]);
});
