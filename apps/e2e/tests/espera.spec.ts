import type { Page } from "@playwright/test";
import { alert, button, logIn } from "./support/screens";
import { expect, test } from "./support/test";
import { settled } from "./support/world";

const SLOW = /O servidor pode estar acordando/;

async function hold(page: Page, url: string) {
  let release = () => {};
  const released = new Promise<void>((resolve) => (release = resolve));
  await page.route(url, async (route) => {
    await released;
    await route.continue();
  });
  return () => release();
}

test("a tela da família mostra o esqueleto, explica a demora e depois abre", async ({ world }) => {
  const { ana, lucia } = await world.family();
  await lucia.medication();
  const page = await world.open(ana, { path: "/profile" });
  await settled(page);
  const release = await hold(page, "**/day*");
  await page.goto("/family");
  await expect(page.getByRole("heading", { name: "Lúcia", level: 1 })).toBeVisible();
  const shape = page.locator("main .se-wait-shape");
  await expect(shape).toBeVisible();
  await expect(shape).toHaveAttribute("aria-hidden", "true");
  await expect(page.getByRole("status").filter({ hasText: "Carregando o dia de Lúcia" })).toBeAttached();
  await expect(page.getByText(SLOW)).toBeVisible({ timeout: 10_000 });
  await world.travel(60_000);
  await expect(alert(page)).toHaveCount(0);
  release();
  await settled(page);
  await expect(page.getByText(SLOW)).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Precisa de atenção" })).toBeVisible();
});

test("reduzir animações deixa o esqueleto parado", async ({ world }) => {
  const { ana } = await world.family();
  const { accessibilitySettings } = await ana.ok<{ accessibilitySettings: object }>("GET", "/profile");
  await ana.ok("PATCH", "/profile/settings", { ...accessibilitySettings, reducedMotion: true });
  const page = await world.open(ana, { path: "/profile" });
  await settled(page);
  await expect(page.locator("html")).toHaveAttribute("data-reduced-motion", "true");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await hold(page, "**/care/people/*/network");
  await page.goto("/family/network");
  const bone = page.locator("main .se-bone").first();
  await expect(bone).toBeVisible();
  await expect(bone).toHaveCSS("animation-name", "none");
  await page.evaluate(() => (document.documentElement.dataset.reducedMotion = "false"));
  await expect(bone).toHaveCSS("animation-name", "se-breathe");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(bone).toHaveCSS("animation-name", "none");
});

test("o botão de entrar trabalha até a próxima tela aparecer", async ({ world }) => {
  const ana = await world.account("Ana");
  const page = await world.open(null, { path: "/login" });
  const release = await hold(page, "**/auth/login");
  await logIn(page, ana.email, ana.password);
  await expect(button(page, "Entrando...")).toBeVisible();
  await expect(page.getByText(SLOW)).toBeVisible({ timeout: 10_000 });
  await world.travel(60_000);
  await expect(button(page, "Entrando...")).toBeVisible();
  await page.evaluate(() => {
    const seen: string[] = [];
    Object.assign(window, { seen });
    new MutationObserver(() => {
      const label = document.querySelector("form button[type=submit]")?.textContent;
      if (label) seen.push(label);
    }).observe(document.body, { childList: true, subtree: true, characterData: true });
  });
  release();
  await expect(page).toHaveURL("/family");
  await expect(page.getByRole("heading", { name: "Quem você vai ajudar?" })).toBeVisible();
  expect(await page.evaluate(() => (window as unknown as { seen: string[] }).seen)).not.toContain("Entrar");
});

test("o botão de entrar volta ao normal quando o servidor falha", async ({ world }) => {
  const page = await world.open(null, { path: "/login" });
  await page.route("**/auth/login", (route) => route.fulfill({ status: 503, body: "x" }));
  await logIn(page, "ana@example.com", "senha-ficticia");
  await expect(alert(page)).toBeVisible();
  await expect(button(page, "Entrar")).toBeEnabled();
});
