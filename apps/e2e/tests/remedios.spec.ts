import { addOtherTime, alert, button, chooseTimes, chosenTimes, fillMedication, region, saveMedication } from "./support/screens";
import { expect, test } from "./support/test";
import { DAY, settled } from "./support/world";

test("cadastrar um remédio com vários horários e dias aparece no celular da pessoa", async ({ world }) => {
  const { ana, lucia } = await world.family();
  const phone = await world.open(await lucia.phone());
  const page = await world.open(ana, { path: "/family/medications" });
  await expect(page.getByText("Nenhum remédio cadastrado.")).toBeVisible();
  await button(page, "Adicionar remédio").click();
  await fillMedication(page, "Losartana 50 mg", "1 comprimido, com água", ["20:00", "10:00", "12:30"]);
  await button(page, "Escolher dias").click();
  await button(page, "Quarta").click();
  await button(page, "Sexta").click();
  await button(page, "Conferir e salvar").click();
  await expect(page.getByRole("heading", { name: "Confira antes de salvar" })).toBeFocused();
  await expect(page.getByRole("definition")).toHaveText([
    "Losartana 50 mg",
    "1 comprimido, com água",
    "10h, 12h30 e 20h",
    "Quarta e sexta",
  ]);
  await button(page, "Salvar remédio").click();
  await expect(page.getByRole("heading", { name: "Losartana 50 mg" })).toBeVisible();

  await phone.reload();
  await expect(region(phone, "Losartana 50 mg")).toContainText("Agora, 10h");
  await expect(region(phone, "Depois").getByRole("listitem")).toContainText(["12h30", "20h"]);
  await world.travel(DAY);
  await expect(phone.getByRole("heading", { name: "Nenhum remédio para hoje" })).toBeVisible();
});

test("o formulário não deixa salvar um remédio incompleto", async ({ world }) => {
  const { ana, lucia } = await world.family();
  const page = await world.open(ana, { path: "/family/medications" });
  await button(page, "Adicionar remédio").click();
  const review = button(page, "Conferir e salvar");
  await review.click();
  await expect(alert(page)).toHaveText("Escreva o nome do remédio.");
  await page.getByLabel("Nome", { exact: true }).fill("Losartana");
  await review.click();
  await expect(alert(page)).toHaveText("Escreva quanto tomar, como está na receita.");
  await page.getByLabel(/^Quanto tomar/).fill("1 comprimido");
  await review.click();
  await expect(alert(page)).toHaveText("Escolha pelo menos um horário.");
  await chooseTimes(page, ["10:00"]);
  await button(page, "Escolher dias").click();
  await review.click();
  await expect(alert(page)).toHaveText("Escolha pelo menos um dia da semana.");
  expect(await ana.ok("GET", `${lucia.path}/medications`)).toEqual([]);
});

test("mudar um remédio guarda o que já foi confirmado", async ({ world }) => {
  const { ana, lucia } = await world.family();
  await lucia.medication({ times: ["10:00", "20:00"] });
  const [first] = (await ana.day(lucia)).doses;
  await ana.dose("confirm", lucia, first!);

  const page = await world.open(ana, { path: "/family/medications" });
  await button(page, "Mudar Losartana").click();
  await fillMedication(page, "Losartana 100 mg", "Meio comprimido", ["10:00", "21:00"]);
  await saveMedication(page);
  await expect(page.getByRole("heading", { name: "Losartana 100 mg" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Losartana", exact: true })).toHaveCount(0);

  const { doses } = await ana.day(lucia);
  expect(doses.map(({ name, time, status }) => [name, time, status])).toEqual([
    ["Losartana", "10:00", "confirmed"],
    ["Losartana 100 mg", "21:00", "later"],
  ]);
});

test("minuto quebrado, meia-noite e meio-dia são salvos na hora certa", async ({ world }) => {
  const { ana, lucia } = await world.family();
  const page = await world.open(ana, { path: "/family/medications" });
  await button(page, "Adicionar remédio").click();
  await expect(chosenTimes(page)).toHaveCount(0);
  await fillMedication(page, "Losartana", "1 comprimido", ["00:00", "07:15", "12:00", "23:59"]);
  await expect(page.getByRole("status").getByRole("listitem")).toHaveText([
    "0h (meia-noite)",
    "7h15 da manhã",
    "12h (meio-dia)",
    "23h59 (11h59 da noite)",
  ]);
  await saveMedication(page);
  await expect(page.getByRole("heading", { name: "Losartana" })).toBeVisible();
  await expect(page.getByText("0h, 7h15, 12h e 23h59")).toBeVisible();
  const [saved] = await ana.ok<{ times: string[] }[]>("GET", `${lucia.path}/medications`);
  expect(saved!.times).toEqual(["00:00", "07:15", "12:00", "23:59"]);

  await button(page, "Mudar Losartana").click();
  await expect(chosenTimes(page)).toHaveText(["0h", "7h15", "12h", "23h59"]);
  await button(page, "7h15").click();
  await saveMedication(page);
  await expect(page.getByRole("heading", { name: "Losartana" })).toBeVisible();
  await expect(page.getByText("0h, 12h e 23h59")).toBeVisible();
});

test("8h e 20h não se confundem e horário escrito não some calado", async ({ world }) => {
  const { ana } = await world.family();
  const page = await world.open(ana, { path: "/family/medications" });
  await button(page, "Adicionar remédio").click();
  await fillMedication(page, "Losartana", "1 comprimido", ["08:00"]);
  await button(page, "Outro horário").click();
  await expect(page.getByRole("group", { name: "Outro horário" }).getByText("Outro horário")).toBeFocused();
  const hour = page.getByLabel("Hora", { exact: true });
  await hour.fill("8");
  await button(page, "Adicionar 8h").click();
  await expect(alert(page)).toHaveText("8h já está escolhido.");
  await button(page, "20h (8h da noite)").click();
  await expect(hour).toHaveValue("20");
  await button(page, "Aumentar minutos").click();
  await button(page, "Conferir e salvar").click();
  await expect(alert(page)).toContainText("Você escreveu 20h05, mas ainda não adicionou.");
  await page.getByLabel("Minutos", { exact: true }).fill("61");
  await expect(alert(page).first()).toHaveText("Os minutos vão de 0 a 59.");
  await button(page, "Cancelar horário").click();
  await expect(button(page, "Outro horário")).toBeFocused();
  await addOtherTime(page, "20:05");
  await button(page, "Conferir e salvar").click();
  await expect(page.getByText("8h e 20h05")).toBeVisible();
});

test("remover pede confirmação, some do celular e guarda o confirmado", async ({ world }) => {
  const { ana, lucia } = await world.family();
  await lucia.medication({ times: ["08:00", "10:00", "20:00"] });
  await ana.dose("confirm", lucia, (await ana.day(lucia)).doses[0]!);
  const page = await world.open(ana, { path: "/family/medications" });

  await button(page, "Remover Losartana").click();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("alertdialog")).toHaveCount(0);
  await expect(button(page, "Remover Losartana")).toBeFocused();
  await button(page, "Remover Losartana").click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Remover" }).click();
  await expect(page.getByText("Nenhum remédio cadastrado.")).toBeVisible();

  const { doses } = await ana.day(lucia);
  expect(doses.map(({ time, status }) => [time, status])).toEqual([["08:00", "confirmed"]]);
  const phone = await world.open(await lucia.phone());
  await settled(phone);
  await expect(button(phone, "Já tomei")).toHaveCount(0);
});

test("remédio novo não cobra horários que já passaram", async ({ world }) => {
  const { ana, lucia } = await world.family();
  await ana.ok("POST", `${lucia.path}/medications`, {
    name: "Vitamina",
    instructions: "1 gota",
    times: ["08:00", "10:00", "20:00"],
    weekdays: [3],
  });
  expect((await ana.day(lucia)).doses.map(({ time, status }) => [time, status])).toEqual([
    ["10:00", "now"],
    ["20:00", "later"],
  ]);
});

test("o servidor recusa remédio com dados inválidos", async ({ world }) => {
  const { ana, lucia } = await world.family();
  const valid = { name: "Losartana", instructions: "1", times: ["10:00"], weekdays: [1] };
  const invalid = [
    { name: " " },
    { name: "a".repeat(81) },
    { times: [] },
    { times: ["25:00"] },
    { times: ["10:00", "10:00"] },
    { weekdays: [] },
    { weekdays: [7] },
  ];
  for (const change of invalid) {
    const { status } = await ana.send("POST", `${lucia.path}/medications`, { ...valid, ...change });
    expect(status, JSON.stringify(change)).toBe(400);
  }
  expect(await ana.ok("GET", `${lucia.path}/medications`)).toEqual([]);
});

test("nome e orientação muito longos cabem na tela do celular", async ({ world }) => {
  const { lucia } = await world.family();
  await lucia.medication({ name: "Hidroclorotiazida".repeat(4), instructions: "Tomarcomágua".repeat(20) });
  const page = await world.open(await lucia.phone(), { viewport: { width: 320, height: 640 } });
  await expect(button(page, "Já tomei")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});
