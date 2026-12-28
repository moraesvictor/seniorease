import type { Task } from "@seniorease/domain";
import { addOtherTime, alert, button, region } from "./support/screens";
import { expect, test } from "./support/test";
import { DAY, HOUR, MINUTE, settled } from "./support/world";

test("a família cria, a pessoa conclui por etapas e a família acompanha", async ({ world }) => {
  const { ana, lucia } = await world.family();
  const family = await world.open(ana, { path: "/family/activities" });
  await button(family, "Criar atividade").click();
  await expect(alert(family)).toHaveText("Dê um título para a atividade.");
  await family.getByLabel("Título").fill("Caminhar");
  await family.getByRole("textbox", { name: "Passo 1" }).fill("Calçar o tênis");
  await button(family, "Adicionar passo").click();
  await family.getByRole("textbox", { name: "Passo 2" }).fill("Dar uma volta");
  await button(family, "Criar atividade").click();
  await expect(region(family, "Em andamento")).toContainText("0 de 2 passos feitos");

  const phone = await world.open(await lucia.phone());
  const activities = region(phone, "Atividades de hoje");
  await expect(activities).toContainText("Etapa 1 de 2");
  await expect(activities).toContainText("Calçar o tênis");
  await button(phone, "Concluir esta etapa").click();
  await expect(activities).toContainText("Etapa 2 de 2");
  await expect(activities).toContainText("Dar uma volta");
  await family.reload();
  await expect(region(family, "Em andamento")).toContainText("1 de 2 passos feitos");
  await button(phone, "Concluir esta etapa").click();
  await expect(activities).toContainText("Nenhuma atividade para fazer hoje.");
  await family.reload();
  await expect(region(family, "Concluídas")).toContainText("Caminhar");
  await family.goto("/family/history");
  await expect(family.getByText("Lúcia concluiu um passo de Caminhar")).toHaveCount(2);
});

test.describe("perto da meia-noite", () => {
  test.use({ startAt: "2027-03-10T23:50:00-03:00" });

  test("hoje e amanhã seguem o relógio do aparelho e não mudam quando o dia vira", async ({ world }) => {
    const { ana, lucia } = await world.family();
    const page = await world.open(ana, { path: "/family/activities" });
    await page.getByLabel("Título").fill("Consulta");
    await page.getByRole("textbox", { name: "Passo 1" }).fill("Levar os exames");
    await button(page, "Hoje").click();
    await expect(page.getByText("Quarta-feira, 10 de março. Falta escolher a hora.")).toBeVisible();
    await button(page, "Amanhã").click();
    await button(page, "8h").click();
    await expect(page.getByText("Marcado para quinta-feira, 11 de março, às 8h da manhã.")).toBeVisible();
    await world.travel(20 * MINUTE);
    await page.getByLabel("Título").fill("Consulta médica");
    await expect(page.getByRole("button", { name: "Hoje", pressed: true })).toBeVisible();
    await button(page, "Criar atividade").click();
    await expect(page.getByRole("heading", { name: "Consulta médica" })).toBeVisible();
    await expect(page.getByText("Para quinta-feira, 11 de março, às 8h")).toBeVisible();
    const [task] = await ana.ok<{ reminderAt: string }[]>("GET", `${lucia.path}/tasks`);
    expect(task!.reminderAt).toBe("2027-03-11T11:00:00.000Z");
  });
});

test("quem cuida de si marca o lembrete com os mesmos botões", async ({ world }) => {
  const ana = await world.account("Ana");
  const { accessibilitySettings } = await ana.ok<{ accessibilitySettings: object }>("GET", "/profile");
  await ana.ok("PATCH", "/profile/settings", { ...accessibilitySettings, interfaceMode: "advanced" });
  const page = await world.open(ana, { path: "/tasks" });
  await page.getByLabel("Título").fill("Dentista");
  await page.getByRole("textbox", { name: "Etapa 1" }).fill("Levar a carteirinha");
  await button(page, "Hoje").click();
  await button(page, "Criar atividade").click();
  await expect(alert(page)).toHaveText('Escolha a hora ou toque em "Sem data".');
  await addOtherTime(page, "15:20");
  await button(page, "Criar atividade").click();
  await expect(page.getByText(/^Lembrete: 10 de março de 2027 às 15:20/)).toBeVisible();
  const [task] = await ana.ok<{ reminderAt: string }[]>("GET", "/tasks");
  expect(task!.reminderAt).toBe("2027-03-10T18:20:00.000Z");
});

test("toque duplo conclui só uma etapa", async ({ world }) => {
  const { ana, lucia } = await world.family();
  await lucia.activity("Caminhar", ["Calçar o tênis", "Pegar água", "Dar uma volta"]);
  const page = await world.open(await lucia.phone());
  await button(page, "Concluir esta etapa").scrollIntoViewIfNeeded();
  const { x, y } = (await button(page, "Concluir esta etapa").boundingBox())!;
  await page.mouse.click(x + 40, y + 20);
  await page.waitForFunction(() => document.body.innerText.includes("Etapa 2 de 3"));
  await page.mouse.click(x + 40, y + 20);
  await expect(button(page, "Concluir esta etapa")).toBeEnabled();
  const [task] = await ana.ok<{ steps: { completedAt: string | null }[] }[]>("GET", `${lucia.path}/tasks`);
  expect(task!.steps.filter(({ completedAt }) => completedAt)).toHaveLength(1);
});

test("atividade com data futura só aparece no dia", async ({ world }) => {
  const { lucia } = await world.family();
  await lucia.activity("Consulta", ["Levar os exames"], "2027-03-11T14:00:00-03:00");
  const page = await world.open(await lucia.phone());
  await settled(page);
  await expect(page.getByText("Nenhuma atividade para fazer hoje.")).toBeVisible();
  await world.travel(DAY);
  await expect(page.getByRole("heading", { name: "Consulta" })).toBeVisible();
});

test("atividade com hora marcada mostra a hora no celular da pessoa", async ({ world }) => {
  const { lucia } = await world.family();
  await lucia.activity("Consulta", ["Levar os exames"], "2027-03-10T14:00:00-03:00");
  const page = await world.open(await lucia.phone());
  const activities = region(page, "Atividades de hoje");
  await expect(activities).toContainText("Consulta");
  await expect(activities).toContainText("14h");
});

test("as atividades de hoje seguem a hora do lugar da pessoa, com as sem hora por último", async ({ world }) => {
  const { ana, lucia } = await world.family();
  await ana.ok("PATCH", `${lucia.path}/time-zone`, { timeZone: "America/Manaus" });
  await lucia.activity("Regar as plantas", ["Encher o regador"]);
  await lucia.activity("Consulta", ["Levar os exames"], "2027-03-10T15:00:00-03:00");
  await lucia.activity("Caminhar", ["Calçar o tênis"], "2027-03-10T09:15:00-03:00");
  await lucia.activity("Ligar para a Bia", ["Pegar o telefone"], "2027-03-09T17:00:00-03:00");
  const page = await world.open(await lucia.phone(), { timezoneId: "America/Sao_Paulo" });
  const cards = region(page, "Atividades de hoje").getByRole("listitem");
  await expect(cards).toHaveText([/^Ontem, 16hLigar para a Bia/, /^8h15Caminhar/, /^14hConsulta/, /^Regar as plantas/]);
});

test("repetir o pedido da mesma etapa não conclui outra nem muda a hora", async ({ world }) => {
  const { ana, lucia } = await world.family();
  const { id, steps } = await lucia.activity("Caminhar", ["Calçar o tênis", "Dar uma volta"]);
  const phone = await lucia.phone();
  const complete = (step: number) => phone.ok<Task>("PATCH", `/tasks/${id}/steps/${steps[step]!.id}/complete`);
  const [first] = await Promise.all([1, 2, 3].map(() => complete(0)));
  await world.travel(HOUR);
  const repeated = await complete(0);
  expect(repeated.steps.map(({ completedAt }) => completedAt)).toEqual([first!.steps[0]!.completedAt, null]);
  const done = await complete(1);
  await world.travel(HOUR);
  expect(await complete(1)).toEqual(done);
  const { events } = await ana.history(lucia);
  expect(events.filter(({ type }) => type === "task_step_completed")).toHaveLength(2);
});

test("excluir pede confirmação e some do celular", async ({ world }) => {
  const { ana, lucia } = await world.family();
  await lucia.activity("Caminhar", ["Calçar o tênis"]);
  const phone = await world.open(await lucia.phone());
  await expect(phone.getByRole("heading", { name: "Caminhar" })).toBeVisible();
  const page = await world.open(ana, { path: "/family/activities" });
  await button(page, "Excluir Caminhar").click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Cancelar" }).click();
  await button(page, "Excluir Caminhar").click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Excluir" }).click();
  await expect(page.getByText("Nenhuma atividade cadastrada.")).toBeVisible();
  await button(phone, "Concluir esta etapa").click();
  await expect(alert(phone)).toContainText("Não foi possível concluir a etapa");
  await phone.reload();
  await expect(phone.getByText("Nenhuma atividade para fazer hoje.")).toBeVisible();
});
