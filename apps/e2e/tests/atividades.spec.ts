import { alert, button, region } from "./support/screens";
import { expect, test } from "./support/test";
import { DAY, settled } from "./support/world";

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
  test.fail();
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
  test.fail();
  await expect(activities).toContainText("14h", { timeout: 1_000 });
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
