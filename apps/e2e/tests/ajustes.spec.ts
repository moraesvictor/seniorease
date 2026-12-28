import type { Page } from "@playwright/test";
import { link, logIn } from "./support/screens";
import { expect, test } from "./support/test";

const look = (page: Page) =>
  page.evaluate(() => ({
    scale: document.documentElement.style.getPropertyValue("--font-scale"),
    contrast: document.documentElement.dataset.contrast,
  }));

test("a pessoa muda letra e contraste e o celular lembra", async ({ world }) => {
  const { lucia } = await world.family();
  const page = await world.open(await lucia.phone());
  await link(page, "Ajustes").click();
  await expect(page.getByRole("group")).toHaveCount(2);
  const fontSize = () => page.getByRole("heading", { level: 1 }).evaluate((heading) => parseFloat(getComputedStyle(heading).fontSize));
  const before = await fontSize();
  const saved = page.waitForResponse((response) => response.url().endsWith("/profile/settings") && response.ok());
  await page.getByRole("group", { name: "Tamanho da fonte" }).getByRole("button").last().click();
  await saved;
  expect(await fontSize()).toBeGreaterThan(before);
  const contrastSaved = page.waitForResponse((response) => response.url().endsWith("/profile/settings") && response.ok());
  await page.getByRole("group", { name: "Nível de contraste" }).getByRole("button").last().click();
  await contrastSaved;
  await page.reload();
  await expect.poll(() => look(page)).toEqual({ scale: "2", contrast: "maximum" });
  await link(page, "Voltar para Hoje").click();
  await expect(page).toHaveURL("/today");
});

test("os ajustes da conta acompanham a pessoa em outro aparelho", async ({ world }) => {
  const ana = await world.account("Ana");
  const first = await world.open(ana, { path: "/dashboard" });
  const saved = first.waitForResponse((response) => response.url().endsWith("/profile/settings") && response.ok());
  await first.getByRole("group", { name: "Tamanho da fonte" }).getByRole("button").last().click();
  await saved;
  const second = await world.open(null, { path: "/login" });
  await logIn(second, ana.email, ana.password);
  await expect(second).toHaveURL("/family");
  await expect.poll(async () => (await look(second)).scale).toBe("2");
  await link(second, "Perfil").click();
  await expect(second.getByText(ana.email)).toBeVisible();
});

test("o ajuste de uma pessoa não muda o da outra", async ({ world }) => {
  const { ana, lucia } = await world.family();
  const phone = await lucia.phone();
  const profile = await phone.ok<{ accessibilitySettings: object }>("GET", "/profile");
  await phone.ok("PATCH", "/profile/settings", { ...profile.accessibilitySettings, fontScale: "extra-large" });
  const mine = await ana.ok<{ accessibilitySettings: { fontScale: string } }>("GET", "/profile");
  expect(mine.accessibilitySettings.fontScale).toBe("medium");
});

test("o perfil não promete lembretes que ainda não existem", async ({ world }) => {
  const ana = await world.account("Ana");
  const page = await world.open(ana, { path: "/profile" });
  await expect(page.getByText(ana.email)).toBeVisible();
  await expect(page.getByText(/lembrete|resumo diário|avisar/i)).toHaveCount(0);
});

test("o perfil da conta mostra rede de apoio e o papel com cada pessoa", async ({ world }) => {
  const { ana, lucia } = await world.family();
  const { ana: davi, lucia: joao } = await world.family("João", "Davi");
  await ana.join(davi, joao);
  const page = await world.open(ana, { path: "/profile" });
  const details = page.getByRole("region", { name: "Dados da conta" });
  await expect(details).toContainText("Rede de apoio");
  await expect(details.getByText(`${lucia.name}, responsável`, { exact: true })).toBeVisible();
  await expect(details.getByText("João, apoio", { exact: true })).toBeVisible();

  const newcomer = await world.open(await world.account("Bia"), { path: "/profile" });
  await expect(newcomer.getByText("Você ainda não ajuda ninguém.")).toBeVisible();
});

test("o celular da pessoa mostra o perfil de idoso nos ajustes", async ({ world }) => {
  const { lucia } = await world.family();
  const page = await world.open(await lucia.phone(), { path: "/dashboard" });
  const about = page.getByRole("region", { name: "Sobre este celular" });
  await expect(about.getByText("Idoso", { exact: true })).toBeVisible();
  await expect(about.getByText(lucia.name, { exact: true })).toBeVisible();
  await page.goto("/profile");
  await expect(page).toHaveURL("/today");
});
