import { randomUUID } from "node:crypto";
import type { Page } from "@playwright/test";
import type { CaredPerson, CareOverview, Medication, PairDeviceResult, PairedDevice, Task } from "@seniorease/domain";
import { alert, button, fillMedication, saveMedication } from "./support/screens";
import { expect, test } from "./support/test";
import { MINUTE, settled, Session, type Account, type Person } from "./support/world";

async function loseFirstReply(page: Page, url: string, method = "POST") {
  let lost = 0;
  await page.route(url, async (route) => {
    if (route.request().method() !== method || lost > 0) return route.fallback();
    lost += 1;
    const reply = await route.fetch();
    expect(reply.status()).toBeLessThan(300);
    await route.abort();
  });
}

const types = async (ana: Account, person: Person) => (await ana.history(person)).events.map(({ type }) => type);
const count = async (ana: Account, person: Person, type: string) =>
  (await types(ana, person)).filter((found) => found === type).length;
const medications = (ana: Account, person: Person) => ana.ok<Medication[]>("GET", `${person.path}/medications`);
const tasks = (ana: Account, person: Person) => ana.ok<Task[]>("GET", `${person.path}/tasks`);
const devices = (ana: Account, person: Person) => ana.ok<PairedDevice[]>("GET", `${person.path}/devices`);

const losartana = { name: "Losartana", instructions: "1 comprimido", times: ["10:00"], weekdays: [0, 1, 2, 3, 4, 5, 6] };
const walk = { title: "Caminhar", stepInstructions: ["Calçar o tênis"] };

test("salvar o remédio de novo depois de 20 segundos sem resposta deixa um só", async ({ world }) => {
  const { ana, lucia } = await world.family();
  const page = await world.open(ana, { path: "/family/medications" });
  await button(page, "Adicionar remédio").click();
  await fillMedication(page, "Losartana", "1 comprimido", ["10:00"]);
  let saved = () => {};
  const onServer = new Promise<void>((resolve) => (saved = resolve));
  let sent = 0;
  await page.route("**/medications", async (route) => {
    if (route.request().method() !== "POST" || sent++ > 0) return route.fallback();
    await route.fetch();
    saved();
  });
  await saveMedication(page);
  await onServer;
  await world.travel(21_000);
  await expect(alert(page)).toBeVisible();
  await button(page, "Salvar remédio").click();
  await expect(page.getByText("Remédio salvo: Losartana.")).toBeVisible();
  await page.reload();
  await settled(page);
  await expect(page.getByRole("heading", { level: 2, name: "Losartana" })).toHaveCount(1);
  expect(await medications(ana, lucia)).toHaveLength(1);
  expect(await count(ana, lucia, "medication_created")).toBe(1);
});

test("remédio corrigido depois do erro fica com o conteúdo novo", async ({ world }) => {
  const { ana, lucia } = await world.family();
  const page = await world.open(ana, { path: "/family/medications" });
  await button(page, "Adicionar remédio").click();
  await fillMedication(page, "Losartana", "1 comprimido", ["10:00"]);
  await loseFirstReply(page, "**/medications");
  await saveMedication(page);
  await expect(alert(page)).toBeVisible();
  await button(page, "Voltar e corrigir").click();
  await page.getByLabel(/^Quanto tomar/).fill("2 comprimidos");
  await saveMedication(page);
  await expect(page.getByText("Remédio salvo: Losartana.")).toBeVisible();
  await expect(page.getByText("2 comprimidos")).toBeVisible();
  expect(await medications(ana, lucia)).toMatchObject([{ instructions: "2 comprimidos" }]);
});

test("mudar o remédio e repetir sem ter recebido a resposta gera uma mudança só", async ({ world }) => {
  const { ana, lucia } = await world.family();
  const { id } = await lucia.medication();
  const page = await world.open(ana, { path: "/family/medications" });
  await button(page, "Mudar Losartana").click();
  await page.getByLabel(/^Quanto tomar/).fill("2 comprimidos");
  await loseFirstReply(page, "**/medications/*", "PUT");
  await saveMedication(page);
  await expect(alert(page)).toBeVisible();
  await button(page, "Salvar remédio").click();
  await expect(page.getByText("Remédio salvo: Losartana.")).toBeVisible();

  const change = { ...losartana, instructions: "3 comprimidos" };
  await Promise.all([1, 2, 3].map(() => ana.ok("PUT", `${lucia.path}/medications/${id}`, change)));
  expect(await count(ana, lucia, "medication_updated")).toBe(2);
  const versions = await world.sql('SELECT "id" FROM "care_medication_versions" WHERE "medicationId" = $1', [id]);
  expect(versions).toHaveLength(3);
});

for (const path of ["/family/activities", "/tasks"]) {
  test(`atividade repetida em ${path} é uma só e guarda a última correção`, async ({ world }) => {
    const { ana, lucia } = await world.family();
    const list = () => (path === "/tasks" ? ana.ok<Task[]>("GET", "/tasks") : tasks(ana, lucia));
    const { accessibilitySettings } = await ana.ok<{ accessibilitySettings: object }>("GET", "/profile");
    await ana.ok("PATCH", "/profile/settings", { ...accessibilitySettings, interfaceMode: "advanced" });
    const page = await world.open(ana, { path });
    const fill = async (title: string) => {
      await page.getByLabel("Título").fill(title);
      await page.getByRole("textbox", { name: /^(Passo|Etapa) 1$/ }).fill("Calçar o tênis");
      await button(page, "Criar atividade").click();
    };
    await loseFirstReply(page, "**/tasks");
    await fill("Caminhar");
    await expect(alert(page)).toBeVisible();
    await button(page, "Criar atividade").click();
    await expect(page.getByRole("heading", { name: "Caminhar", exact: true })).toHaveCount(1);
    await expect(page.getByLabel("Título")).toHaveValue("");
    expect(await list()).toHaveLength(1);

    await page.unroute("**/tasks");
    await loseFirstReply(page, "**/tasks");
    await fill("Dentista");
    await expect(alert(page)).toBeVisible();
    await page.getByLabel("Título").fill("Dentista às 15h");
    await button(page, "Criar atividade").click();
    await expect(page.getByRole("heading", { name: "Dentista às 15h" })).toBeVisible();
    expect((await list()).map(({ title }) => title).sort()).toEqual(["Caminhar", "Dentista às 15h"]);
  });
}

test("pessoa cadastrada de novo com o rascunho recarregado é uma só", async ({ world }) => {
  const ana = await world.account("Ana");
  const page = await world.open(ana, { path: "/family/new-person" });
  await page.getByLabel("Nome da pessoa").fill("Lúcia");
  await page.getByLabel(/^Você é o quê/).fill("filha");
  await page.getByRole("checkbox").check();
  await loseFirstReply(page, "**/care/people");
  await button(page, "Cadastrar e conectar o celular").click();
  await expect(alert(page)).toBeVisible();

  await page.reload();
  await expect(page.getByLabel("Nome da pessoa")).toHaveValue("Lúcia");
  await page.getByLabel("Nome da pessoa").fill("Lúcia Souza");
  await page.getByRole("checkbox").check();
  await button(page, "Cadastrar e conectar o celular").click();
  await expect(page.getByRole("heading", { name: "Lúcia já está no cadastro" })).toBeVisible();

  await page.getByLabel("Nome da pessoa").fill("Lúcia");
  await button(page, "Cadastrar e conectar o celular").click();
  await expect(page.locator(".fam-code")).toBeVisible();
  const { caringFor } = await ana.ok<CareOverview>("GET", "/care/me");
  expect(caringFor.map(({ name }) => name)).toEqual(["Lúcia"]);
});

test("celular que não recebeu a resposta conecta na segunda vez, sem aparelho a mais", async ({ world }) => {
  const { ana, lucia } = await world.family();
  const page = await world.open(null, { path: `/pair#${await lucia.pairingCode()}` });
  await expect(button(page, "Sim, conectar")).toBeVisible();
  await loseFirstReply(page, "**/devices/pair");
  await button(page, "Sim, conectar").click();
  await expect(alert(page)).toBeVisible();
  await button(page, "Sim, conectar").click();
  await expect(page).toHaveURL("/today");
  expect(await devices(ana, lucia)).toHaveLength(1);
  expect(await count(ana, lucia, "device_paired")).toBe(1);
});

test("convite aceito sem receber a resposta funciona na segunda vez", async ({ world }) => {
  const { ana, lucia } = await world.family();
  const bia = await world.account("Bia");
  const { code } = await ana.invite(lucia);
  const page = await world.open(bia, { path: "/family/join" });
  await page.getByLabel("Código do convite").fill(code);
  await button(page, "Ver convite").click();
  await expect(button(page, "Aceitar convite")).toBeVisible();
  await loseFirstReply(page, "**/invites/accept");
  await button(page, "Aceitar convite").click();
  await expect(alert(page)).toBeVisible();
  await button(page, "Aceitar convite").click();
  await expect(page.getByText("Você entrou na rede de Lúcia.")).toBeVisible();
  expect(await ana.network(lucia)).toHaveLength(2);
  expect((await (await world.account("Caio")).send("POST", "/care/invites/accept", { code })).status).toBe(410);
});

test("pedidos iguais ao mesmo tempo criam um registro e um evento", async ({ world }) => {
  const { ana, lucia } = await world.family();
  const attemptId = randomUUID();
  const send = <T>(path: string, body: object) =>
    Promise.all([1, 2, 3, 4].map(() => ana.ok<T>("POST", path, { ...body, attemptId })));
  const ids = (list: { id: string }[]) => new Set(list.map(({ id }) => id)).size;

  expect(ids(await send<Medication>(`${lucia.path}/medications`, losartana))).toBe(1);
  expect(ids(await send<Task>(`${lucia.path}/tasks`, walk))).toBe(1);
  const people = await send<CaredPerson>("/care/people", { name: "Jorge", relationship: "sobrinha", consentConfirmed: true });
  expect(new Set(people.map(({ personId }) => personId)).size).toBe(1);

  expect(await medications(ana, lucia)).toHaveLength(1);
  expect(await tasks(ana, lucia)).toHaveLength(1);
  expect((await ana.ok<CareOverview>("GET", "/care/me")).caringFor).toHaveLength(2);
  expect(await count(ana, lucia, "medication_created")).toBe(1);
  expect(await count(ana, lucia, "task_created")).toBe(1);
});

test("a mesma tentativa em outra conta ou pessoa é independente", async ({ world }) => {
  const { ana, lucia } = await world.family();
  const { ana: bia, lucia: jorge } = await world.family("Jorge", "Bia");
  const attemptId = randomUUID();
  const first = await ana.ok<Medication>("POST", `${lucia.path}/medications`, { ...losartana, attemptId });
  const other = { ...losartana, name: "Dipirona" };

  for (const id of [attemptId, first.id]) {
    const reply = await bia.send<Medication>("POST", `${jorge.path}/medications`, { ...other, attemptId: id });
    expect(reply.status).toBe(201);
    expect(reply.body).toMatchObject({ name: "Dipirona", personId: jorge.id });
    expect([attemptId, first.id]).not.toContain(reply.body.id);
  }
  expect((await bia.send("POST", `${lucia.path}/medications`, { ...other, attemptId })).status).toBe(404);
  expect(await medications(ana, lucia)).toEqual([first]);
});

test("tentativa repetida com outro conteúdo não passa por salva", async ({ world }) => {
  const { ana, lucia } = await world.family();
  const attemptId = randomUUID();
  const path = `${lucia.path}/medications`;
  const { id } = await ana.ok<Medication>("POST", path, { ...losartana, attemptId });
  const changed = await ana.send("POST", path, { ...losartana, times: ["12:00"], attemptId });
  expect(changed).toMatchObject({ status: 409, body: { savedId: id } });
  expect((await medications(ana, lucia))[0]!.times).toEqual(["10:00"]);

  await ana.ok("DELETE", `${path}/${id}`);
  expect((await ana.send("POST", path, { ...losartana, attemptId })).status).toBe(410);
  expect(await medications(ana, lucia)).toEqual([]);
  expect((await ana.send("POST", path, { ...losartana, attemptId: "x" })).status).toBe(400);
});

test("atividade já começada não é trocada por uma tentativa com outro conteúdo", async ({ world }) => {
  const { ana, lucia } = await world.family();
  const attemptId = randomUUID();
  const { id, steps } = await ana.ok<Task>("POST", `${lucia.path}/tasks`, { ...walk, attemptId });
  await (await lucia.phone()).ok("PATCH", `/tasks/${id}/steps/${steps[0]!.id}/complete`);
  expect(await ana.ok<Task>("POST", `${lucia.path}/tasks`, { ...walk, attemptId })).toMatchObject({ id });
  const changed = await ana.send<object>("POST", `${lucia.path}/tasks`, { ...walk, title: "Correr", attemptId });
  expect(changed.status).toBe(409);
  expect(changed.body).not.toHaveProperty("savedId");
  expect(await tasks(ana, lucia)).toMatchObject([{ id, title: "Caminhar", status: "completed" }]);
});

test("só a tentativa original repete a conexão, por pouco tempo e antes do primeiro uso", async ({ world }) => {
  const { ana, lucia } = await world.family();
  const visitor = new Session(world, null, "device");
  const pair = (code: string, attemptId?: string) =>
    visitor.send<PairDeviceResult>("POST", "/care/devices/pair", { code, attemptId });

  const code = await lucia.pairingCode();
  const attemptId = randomUUID();
  const replies = await Promise.all([pair(code, attemptId), pair(code, attemptId)]);
  expect(replies.map(({ status }) => status)).toEqual([200, 200]);
  expect((await pair(code, randomUUID())).status).toBe(400);
  expect((await pair(code)).status).toBe(400);
  expect((await pair(await lucia.pairingCode(), attemptId)).status).toBe(200);
  expect(await devices(ana, lucia)).toHaveLength(2);

  await new Session(world, replies[0]!.body.accessToken, "device").ok("GET", "/care/me");
  expect((await pair(code, attemptId)).status).toBe(400);

  const late = await lucia.pairingCode();
  const lateAttempt = randomUUID();
  expect((await pair(late, lateAttempt)).status).toBe(200);
  await world.travel(11 * MINUTE);
  expect((await pair(late, lateAttempt)).status).toBe(400);

  const revoked = await lucia.pairingCode();
  const revokedAttempt = randomUUID();
  await pair(revoked, revokedAttempt);
  for (const { id } of await devices(ana, lucia)) await ana.ok("DELETE", `${lucia.path}/devices/${id}`);
  expect((await pair(revoked, revokedAttempt)).status).toBe(400);
});
