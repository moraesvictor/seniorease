import { expect, type Page } from "@playwright/test";

export const button = (page: Page, name: string | RegExp) =>
  page.getByRole("button", typeof name === "string" ? { name, exact: true } : { name });

export const link = (page: Page, name: string | RegExp) =>
  page.getByRole("link", typeof name === "string" ? { name, exact: true } : { name });

export const region = (page: Page, name: string | RegExp) =>
  page.getByRole("region", typeof name === "string" ? { name, exact: true } : { name });

export const alert = (page: Page) => page.locator("main").getByRole("alert");

export async function signUp(page: Page, name: string, email: string, password = "senha-ficticia") {
  await page.getByLabel("Nome completo").fill(name);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel(/^Senha/).fill(password);
  await button(page, "Criar conta").click();
}

export async function logIn(page: Page, email: string, password: string) {
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Senha").fill(password);
  await button(page, "Entrar").click();
}

export async function readCode(page: Page) {
  return (await page.locator(".fam-code").innerText()).replace(/\s/g, "");
}

export async function fillMedication(page: Page, name: string, instructions: string, times: string[]) {
  await page.getByLabel("Nome", { exact: true }).fill(name);
  await page.getByLabel(/^Quanto tomar/).fill(instructions);
  for (const [index, time] of times.entries()) {
    if (index > 0) await button(page, "Adicionar horário").click();
    await page.getByLabel(`Horário ${index + 1}`, { exact: true }).fill(time);
  }
}

export async function saveMedication(page: Page) {
  await button(page, "Conferir e salvar").click();
  await expect(page.getByRole("heading", { name: "Confira antes de salvar" })).toBeVisible();
  await button(page, "Salvar remédio").click();
}

export async function pressUntilFocused(page: Page, name: string | RegExp, role: "button" | "link" | "textbox" = "button") {
  const target = page.getByRole(role, typeof name === "string" ? { name, exact: true } : { name }).first();
  await expect(target).toBeVisible();
  for (let presses = 0; presses < 40; presses += 1) {
    if (await target.evaluate((element) => element === document.activeElement)) return target;
    await page.keyboard.press("Tab");
  }
  throw new Error(`O teclado não chegou em ${name}`);
}
