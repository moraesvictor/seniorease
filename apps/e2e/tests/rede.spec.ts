import { alert, button, link, readCode, region } from "./support/screens";
import { expect, test } from "./support/test";
import { HOUR, settled } from "./support/world";

test("convidar, conferir e aceitar com outra conta", async ({ world }) => {
  const { ana, lucia } = await world.family();
  const family = await world.open(ana, { path: "/family/network" });
  await family.getByLabel(/^Essa pessoa é o quê/).fill("Neta");
  await button(family, "Criar código").click();
  await expect(family.getByRole("heading", { name: "Código do convite" })).toBeFocused();
  const code = await readCode(family);
  await button(family, "Copiar código").click();
  await expect(family.getByText("Código copiado.")).toBeVisible();
  expect(await family.evaluate(() => navigator.clipboard.readText())).toBe(code);

  const bia = await world.open(await world.account("Bia"));
  await link(bia, "Entrar com um código").click();
  await bia.getByLabel("Código do convite").fill(code.toLowerCase());
  await button(bia, "Ver convite").click();
  await expect(bia.getByRole("heading", { name: `Ajudar ${lucia.name}?` })).toBeFocused();
  await expect(bia.getByText("Ana convidou você para a rede de apoio de Lúcia.")).toBeVisible();
  await expect(bia.getByText("Seu papel: Apoio")).toBeVisible();
  await button(bia, "Agora não").click();
  expect(await ana.network(lucia)).toHaveLength(1);
  await button(bia, "Ver convite").click();
  await button(bia, "Aceitar convite").click();
  await expect(bia).toHaveURL("/family");
  await expect(bia.getByRole("heading", { name: "Lúcia", level: 1 })).toBeVisible();

  await family.reload();
  await expect(family.getByRole("heading", { name: "Bia, Neta" })).toBeVisible();
});

test("convite usado, vencido, errado e do próprio autor são recusados", async ({ world }) => {
  const { ana, lucia } = await world.family();
  const bia = await world.account("Bia");
  const caio = await world.account("Caio");
  const accept = async (account: typeof ana, code: string) =>
    (await account.send("POST", "/care/invites/accept", { code })).status;

  const used = await ana.invite(lucia);
  expect(await accept(ana, used.code)).toBe(400);
  expect(await accept(bia, used.code)).toBe(200);
  expect(await accept(caio, used.code)).toBe(410);
  expect(await accept(caio, "ZZZZZZZZ")).toBe(404);
  const again = await ana.invite(lucia, "responsible");
  expect(await accept(bia, again.code)).toBe(409);
  const expired = await ana.invite(lucia);
  await world.travel(48 * HOUR + 1_000);
  expect(await accept(caio, expired.code)).toBe(410);
  expect(await ana.network(lucia)).toHaveLength(2);
});

test("duas contas com o mesmo convite: só uma entra", async ({ world }) => {
  const { ana, lucia } = await world.family();
  const guests = await Promise.all(["Bia", "Caio"].map((name) => world.account(name)));
  const { code } = await ana.invite(lucia);
  const replies = await Promise.all(guests.map((guest) => guest.send("POST", "/care/invites/accept", { code })));
  expect(replies.map(({ status }) => status).sort()).toEqual([200, 410]);
  expect(await ana.network(lucia)).toHaveLength(2);
});

test("convite de quem deixou de ser responsável não vale", async ({ world }) => {
  const { ana, lucia } = await world.family();
  const bia = await (await world.account("Bia")).join(ana, lucia, "responsible");
  const { code } = await bia.invite(lucia);
  const pairing = await bia.ok<{ code: string }>("POST", `${lucia.path}/devices/pairing`);
  const membership = (await ana.network(lucia)).find(({ name }) => name === "Bia")!;
  await ana.ok("PATCH", `${lucia.path}/members/${membership.id}`, { role: "supporter" });
  const caio = await world.account("Caio");
  expect((await caio.send("POST", "/care/invites/accept", { code })).status).toBe(410);
  expect((await caio.send("POST", "/care/devices/pair", { code: pairing.code })).status).toBe(400);
});

test("mudar papel, espera e ordem da rede", async ({ world }) => {
  const { ana, lucia } = await world.family();
  await (await world.account("Bia")).join(ana, lucia);
  const page = await world.open(ana, { path: "/family/network" });
  await button(page, "Mudar Bia").click();
  await page.getByLabel("Espera em minutos").fill("dez");
  await button(page, "Salvar").click();
  await expect(alert(page)).toHaveText("Escreva a espera em minutos, só com números.");
  await page.getByLabel("Espera em minutos").fill("5");
  const editor = page.locator("form").filter({ has: page.getByLabel("Espera em minutos") });
  await editor.getByRole("button", { name: "Responsável" }).click();
  await button(page, "Salvar").click();
  await expect(page.getByText("Espera: 5 minutos")).toBeVisible();
  await button(page, "Subir Bia").click();
  await expect(page.getByRole("listitem").filter({ hasText: "Posição" }).first()).toContainText("Bia");
  expect((await ana.network(lucia)).map(({ name, role, delayMinutes }) => [name, role, delayMinutes])).toEqual([
    ["Bia", "responsible", 5],
    ["Ana", "responsible", 15],
  ]);
});

test("a única pessoa responsável não consegue sair nem virar apoio", async ({ world }) => {
  const { ana, lucia } = await world.family();
  await (await world.account("Bia")).join(ana, lucia);
  const page = await world.open(ana, { path: "/family/network" });
  await button(page, "Sair da rede").click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Sair" }).click();
  await expect(alert(page)).toHaveText("Escolha outra pessoa responsável antes de fazer esta mudança.");
  const [me] = await ana.network(lucia);
  expect((await ana.send("PATCH", `${lucia.path}/members/${me!.id}`, { role: "supporter" })).status).toBe(409);
  expect(await ana.network(lucia)).toHaveLength(2);
});

test("dois responsáveis saindo juntos não deixam a pessoa sozinha", async ({ world }) => {
  const { ana, lucia } = await world.family();
  const bia = await (await world.account("Bia")).join(ana, lucia, "responsible");
  const network = await ana.network(lucia);
  const replies = await Promise.all(
    [ana, bia].map((account) => {
      const { id } = network.find(({ name }) => name === account.name)!;
      return account.send("DELETE", `${lucia.path}/members/${id}`);
    }),
  );
  expect(replies.map(({ status }) => status).sort()).toEqual([204, 409]);
});

test("quem é apoio sai da rede quando quiser e deixa de ver o dia", async ({ world }) => {
  const { ana, lucia } = await world.family();
  const bia = await (await world.account("Bia")).join(ana, lucia);
  const page = await world.open(bia, { path: "/family/network" });
  await button(page, "Sair da rede").click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Sair" }).click();
  await expect(page.getByRole("heading", { name: "Quem você vai ajudar?" })).toBeVisible();
  expect((await bia.send("GET", `${lucia.path}/day`)).status).toBe(404);
});

test("quem é tirado da rede perde o acesso com a tela aberta", async ({ world }) => {
  const { ana, lucia } = await world.family();
  const bia = await (await world.account("Bia")).join(ana, lucia);
  await lucia.medication({ times: ["08:00"] });
  const page = await world.open(bia);
  await expect(button(page, "Já tomou: Losartana, 8h")).toBeVisible();

  const family = await world.open(ana, { path: "/family/network" });
  await button(family, "Remover Bia").click();
  await family.getByRole("alertdialog").getByRole("button", { name: "Remover" }).click();
  await expect(family.getByRole("heading", { name: "Bia, Neta" })).toHaveCount(0);

  await button(page, "Já tomou: Losartana, 8h").click();
  await expect(page.getByRole("heading", { name: "Quem você vai ajudar?" })).toBeVisible();
  await expect(page.getByText("Losartana")).toHaveCount(0);
  expect((await ana.day(lucia)).doses[0]?.confirmedBy).toBeNull();
});

test("quem cuida de duas pessoas não mistura os dados", async ({ world }) => {
  const { ana, lucia } = await world.family();
  const joao = await ana.addPerson("João");
  await lucia.medication({ name: "Losartana", times: ["08:00"] });
  await joao.medication({ name: "Insulina", times: ["09:00"] });
  const page = await world.open(ana);
  const picker = page.getByRole("group", { name: "Quem você quer ver" });
  await picker.getByRole("button", { name: "João" }).click();
  await expect(region(page, "Hoje")).toContainText("Insulina");
  await expect(page.getByText("Losartana")).toHaveCount(0);
  await page.reload();
  await settled(page);
  await expect(page.getByRole("heading", { name: "João", level: 1 })).toBeVisible();
  await button(page, "Já tomou: Insulina, 9h").click();
  await expect(region(page, "Hoje")).toContainText("Confirmado por você");
  expect((await ana.day(lucia)).doses[0]?.status).toBe("unconfirmed");
});

test("a tela do cadastro orienta a única responsável e deixa sair quando há outra", async ({ world }) => {
  const { ana, lucia } = await world.family();
  const bia = await (await world.account("Bia")).join(ana, lucia);
  const page = await world.open(ana);
  await link(page, "Cadastro e opções").click();
  await expect(page.getByRole("heading", { name: "Cadastro de Lúcia", level: 1 })).toBeVisible();
  const leaving = region(page, "Parar de acompanhar");
  await expect(leaving).toContainText("Você é a única pessoa responsável por Lúcia.");
  await expect(button(page, "Sair da rede")).toHaveCount(0);

  await leaving.getByRole("link", { name: "Escolher outra pessoa responsável" }).click();
  await button(page, "Mudar Bia").click();
  const editor = page.locator("form").filter({ has: page.getByLabel("Espera em minutos") });
  await editor.getByRole("button", { name: "Responsável" }).click();
  await button(page, "Salvar").click();
  await expect(page.getByText("Mudanças salvas: Bia.")).toBeVisible();

  await page.goto("/family/person");
  await button(page, "Sair da rede").click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Sair" }).click();
  await expect(page).toHaveURL("/family");
  await expect(page.getByRole("heading", { name: "Quem você vai ajudar?" })).toBeVisible();
  expect((await bia.network(lucia)).map(({ name }) => name)).toEqual(["Bia"]);
});

test("desconectar o celular e excluir a pessoa pela tela do cadastro", async ({ world }) => {
  const { ana, lucia } = await world.family();
  const joao = await ana.addPerson("João");
  await lucia.phone();
  const page = await world.open(ana, { path: "/family/person" });
  await expect(region(page, "Celular de Lúcia")).toContainText("Conectado:");
  await expect(link(page, "Conectar celular")).toHaveCount(0);
  await link(page, "Desconectar celular").click();
  await button(page, /^Desconectar/).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Desconectar" }).click();
  await expect(button(page, "Criar código")).toBeVisible();
  expect(await ana.ok("GET", `${lucia.path}/devices`)).toEqual([]);

  await page.goto("/family/person");
  await expect(link(page, "Conectar celular")).toBeVisible();
  await expect(link(page, /^Desconectar/)).toHaveCount(0);
  await link(page, "Excluir pessoa").click();
  await button(page, "Excluir Lúcia").click();
  await expect(alert(page)).toContainText("O nome não confere.");
  await page.getByLabel("Para confirmar, digite o nome: Lúcia").fill("Lúcia");
  await button(page, "Excluir Lúcia").click();
  await expect(page.getByRole("heading", { name: "Lúcia não está mais no SeniorEase" })).toBeVisible();
  expect((await ana.send("GET", `${lucia.path}/day`)).status).toBe(404);
  expect((await ana.send("GET", `${joao.path}/day`)).status).toBe(200);
});
