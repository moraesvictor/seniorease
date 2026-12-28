import { chosenPlace, pressUntilFocused, readCode } from "./support/screens";
import { expect, test } from "./support/test";
import { DESKTOP } from "./support/world";

test("o caminho principal funciona só com o teclado", async ({ world }) => {
  const page = await world.open(await world.account("Ana"), { viewport: DESKTOP });
  const { keyboard } = page;
  const press = async (name: string | RegExp, role: "button" | "link" = "button") => {
    await pressUntilFocused(page, name, role);
    await keyboard.press("Enter");
  };
  const type = async (name: string | RegExp, text: string) => {
    await pressUntilFocused(page, name, "textbox");
    await keyboard.type(text);
  };

  await press("Cadastrar uma pessoa", "link");
  await type("Nome da pessoa", "Lúcia");
  await type(/^Você é o quê dela/, "Filha");
  await keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Sim, no mesmo", pressed: true })).toBeFocused();
  await press("Não, em outro lugar");
  const search = page.getByLabel("Em que cidade, estado ou país?");
  await expect(search).toBeFocused();
  await keyboard.type("portugal");
  await keyboard.press("Enter");
  await expect(search).toBeFocused();
  await press(/^Portugal, continente/);
  await expect(chosenPlace(page)).toBeFocused();
  await expect(chosenPlace(page)).toContainText("Horário de Lisboa");
  await page.getByRole("button", { name: "Sim, no mesmo" }).focus();
  await keyboard.press("Enter");
  await expect(chosenPlace(page)).toContainText("Horário de Brasília");
  await page.getByRole("checkbox").focus();
  await keyboard.press("Space");
  await press("Cadastrar e conectar o celular");
  await expect(page.getByRole("heading", { name: "Cadastro de Lúcia pronto" })).toBeFocused();
  const code = await readCode(page);

  await press("Cadastrar remédios", "link");
  await press("Adicionar remédio");
  await type("Nome", "Losartana");
  await type(/^Quanto tomar/, "1 comprimido");
  await press("20h");
  await press("Outro horário");
  await type("Hora", "10");
  await keyboard.press("Enter");
  await expect(page.getByRole("button", { name: "Outro horário" })).toBeFocused();
  await expect(page.getByRole("status").getByRole("listitem")).toHaveText(["10h da manhã", "20h (8h da noite)"]);
  await press("Conferir e salvar");
  await expect(page.getByRole("heading", { name: "Confira antes de salvar" })).toBeFocused();
  await press("Salvar remédio");
  await expect(page.getByRole("heading", { name: "Losartana" })).toBeVisible();

  const phone = await world.open(null, { path: "/pair" });
  await (await pressUntilFocused(phone, "Código de 8 letras e números", "textbox")).pressSequentially(code);
  await phone.keyboard.press("Enter");
  await expect(phone.getByRole("heading", { name: "Este celular é de Lúcia?" })).toBeFocused();
  await pressUntilFocused(phone, "Sim, conectar");
  await phone.keyboard.press("Enter");
  await pressUntilFocused(phone, "Já tomei");
  await phone.keyboard.press("Enter");
  await expect(phone.getByRole("heading", { name: "Tudo certo!" })).toBeFocused();
});

test("a janela de confirmação prende o foco e devolve no fim", async ({ world }) => {
  const { ana, lucia } = await world.family();
  await lucia.medication();
  const page = await world.open(ana, { path: "/family/medications", viewport: DESKTOP });
  await pressUntilFocused(page, "Remover Losartana");
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("alertdialog", { name: "Remover remédio" });
  await expect(dialog.getByRole("button", { name: "Cancelar" })).toBeFocused();
  for (const name of ["Remover", "Cancelar", "Remover"]) {
    await page.keyboard.press("Tab");
    await expect(dialog.getByRole("button", { name })).toBeFocused();
  }
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Remover Losartana" })).toBeFocused();
});
