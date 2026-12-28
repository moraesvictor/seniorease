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
  await chooseTimes(page, times);
}

export const timeName = (time: string) => {
  const [hour, minute] = time.split(":");
  return `${Number(hour)}h${minute === "00" ? "" : minute}`;
};

export const chosenTimes = (page: Page) =>
  page.getByRole("group", { name: "Horários" }).getByRole("button", { pressed: true });

export async function addOtherTime(page: Page, time: string) {
  const [hour, minute] = time.split(":");
  await button(page, "Outro horário").click();
  await page.getByLabel("Hora", { exact: true }).fill(hour!);
  await page.getByLabel("Minutos", { exact: true }).fill(minute!);
  await button(page, `Adicionar ${timeName(time)}`).click();
  await expect(page.getByRole("button", { name: timeName(time), exact: true, pressed: true })).toBeVisible();
}

export async function chooseTimes(page: Page, times: string[]) {
  const names = times.map(timeName);
  await expect(page.getByRole("group", { name: "Horários" })).toBeVisible();
  for (const chosen of await chosenTimes(page).allInnerTexts()) {
    if (!names.includes(chosen.trim())) await button(page, chosen.trim()).click();
  }
  for (const time of times) {
    const option = button(page, timeName(time));
    if ((await option.count()) === 0) await addOtherTime(page, time);
    else if ((await option.getAttribute("aria-pressed")) === "false") await option.click();
  }
  await expect(chosenTimes(page)).toHaveCount(times.length);
}

export const chosenPlace = (page: Page) => page.getByRole("group", { name: "Horário escolhido" });

export async function choosePlace(page: Page, text: string, name: RegExp) {
  const search = page.getByLabel("Em que cidade, estado ou país?");
  if ((await search.count()) === 0) await button(page, "Não, em outro lugar").click();
  await search.fill(text);
  await button(page, name).click();
  await expect(chosenPlace(page)).toBeFocused();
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
