import { randomUUID } from "node:crypto";
import type { Page } from "@playwright/test";
import { choosePlace, chosenPlace, alert, button, link, logIn, signUp } from "./support/screens";
import { expect, test } from "./support/test";
import { DAY } from "./support/world";

interface GoogleAnswer {
  sub: string;
  email: string;
  name: string;
}

async function fakeGoogle(page: Page, answer: GoogleAnswer | { error: string }) {
  const response =
    "error" in answer
      ? answer
      : { code: `fake.${Buffer.from(JSON.stringify({ ...answer, email_verified: true })).toString("base64url")}` };
  await page.route("https://accounts.google.com/**", (route) =>
    route.fulfill({
      contentType: "text/javascript",
      body: `window.google={accounts:{oauth2:{initCodeClient:(options)=>({requestCode(){options.callback({...${JSON.stringify(response)},state:options.state})}})}}}`,
    }),
  );
}

test("a primeira tela leva cada celular para o seu caminho", async ({ world }) => {
  const page = await world.open(null);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("No celular de quem está sendo instalado o SeniorEase?");
  await link(page, /^Idoso/).click();
  await expect(page).toHaveURL("/pair");
  await link(page, /Voltar/).click();
  await link(page, /^Rede de apoio/).click();
  await expect(page).toHaveURL("/login");
});

test("criar conta leva para a tela da família vazia", async ({ world }) => {
  const page = await world.open(null, { path: "/register" });
  await signUp(page, "Ana", `${randomUUID()}@example.com`);
  await expect(page).toHaveURL("/family");
  await expect(page.getByRole("heading", { name: "Quem você vai ajudar?" })).toBeVisible();
  await expect(link(page, "Cadastrar uma pessoa")).toBeVisible();
  await expect(link(page, "Entrar com um código")).toBeVisible();
});

test("senha curta não cria conta", async ({ world }) => {
  const email = `${randomUUID()}@example.com`;
  const page = await world.open(null, { path: "/register" });
  await signUp(page, "Ana", email, "curta");
  await expect(page).toHaveURL("/register");
  await page.goto("/login");
  await logIn(page, email, "curta");
  await expect(alert(page)).toContainText("Não foi possível entrar");
});

test("email repetido não troca a conta que já existe", async ({ world }) => {
  const ana = await world.account("Ana");
  const page = await world.open(null, { path: "/register" });
  await signUp(page, "Outra", ana.email, "outra-senha");
  await expect(alert(page)).toHaveText("Já existe uma conta com este email.");
  await expect(page).toHaveURL("/register");
  await page.goto("/login");
  await logIn(page, ana.email, ana.password);
  await expect(page).toHaveURL("/family");
});

test("email repetido explica que a conta já existe", async ({ world }) => {
  const ana = await world.account("Ana");
  const page = await world.open(null, { path: "/register" });
  await signUp(page, "Ana", ana.email);
  await expect(alert(page)).toContainText(/já existe|já tem/i);
});

test("entrar, sair e não voltar sem senha", async ({ world }) => {
  const ana = await world.account("Ana");
  const page = await world.open(null, { path: "/login" });
  await logIn(page, ana.email, ana.password);
  await expect(page).toHaveURL("/family");
  await button(page, "Sair").click();
  await expect(page).toHaveURL("/login");
  await page.goto("/family");
  await expect(page).toHaveURL("/login");
  await page.goBack();
  await expect(page.getByRole("heading", { name: "Quem você vai ajudar?" })).toHaveCount(0);
});

test("senha errada e email desconhecido mostram a mesma mensagem", async ({ world }) => {
  const ana = await world.account("Ana");
  const page = await world.open(null, { path: "/login" });
  await logIn(page, ana.email, "senha-errada");
  await expect(alert(page)).toBeVisible();
  const wrongPassword = await alert(page).innerText();
  await page.reload();
  await logIn(page, `${randomUUID()}@example.com`, ana.password);
  await expect(alert(page)).toHaveText(wrongPassword);
  await expect(page).toHaveURL("/login");
});

test("entrar funciona com o email em letras maiúsculas", async ({ world }) => {
  const ana = await world.account("Ana");
  const page = await world.open(null, { path: "/login" });
  await logIn(page, ana.email.toUpperCase(), ana.password);
  await expect(page.getByRole("heading", { name: "Quem você vai ajudar?" })).toBeVisible();
});

test("entrar sem internet fala da internet e não da senha", async ({ world }) => {
  const ana = await world.account("Ana");
  const page = await world.open(null, { path: "/login" });
  await page.route("**/auth/login", (route) => route.abort("internetdisconnected"));
  await logIn(page, ana.email, ana.password);
  await expect(alert(page)).toContainText(/internet|conectar/i);
});

test("conta criada com letras maiúsculas entra com minúsculas e não se repete", async ({ world }) => {
  const email = `Ana.${randomUUID()}@Example.com`;
  const page = await world.open(null, { path: "/register" });
  await signUp(page, "Ana", email);
  await expect(page).toHaveURL("/family");
  await button(page, "Sair").click();
  await logIn(page, email.toLowerCase(), "senha-ficticia");
  await expect(page).toHaveURL("/family");
  await button(page, "Sair").click();
  await page.goto("/register");
  await signUp(page, "Ana", email.toUpperCase());
  await expect(alert(page)).toHaveText("Já existe uma conta com este email.");
});

test("duas contas antigas parecidas continuam separadas", async ({ world }) => {
  const first = await world.account("Ana");
  const second = await world.account("Bia");
  const written = first.email.replace("example", "Example");
  await world.sql(`update users set email = $1 where email = $2`, [written, second.email]);
  for (const [email, name] of [
    [first.email, "Ana"],
    [written, "Bia"],
  ] as const) {
    const page = await world.open(null, { path: "/login" });
    await logIn(page, email, first.password);
    await expect(page).toHaveURL("/family");
    await page.goto("/profile");
    await expect(page.getByText(name, { exact: true })).toBeVisible();
  }
});

for (const [path, action] of [
  ["/login", "/auth/login"],
  ["/register", "/auth/register"],
] as const) {
  test(`servidor fora do ar em ${path} não culpa os dados`, async ({ world }) => {
    const page = await world.open(null, { path });
    await page.route(`**${action}`, (route) => route.fulfill({ status: 503, body: "x" }));
    const email = `${randomUUID()}@example.com`;
    if (path === "/login") await logIn(page, email, "senha-ficticia");
    else await signUp(page, "Ana", email);
    await expect(alert(page)).toHaveText("O SeniorEase está com um problema agora. Tente de novo em alguns minutos.");
  });
}

test("quando a sessão termina, explica e volta para a mesma tela", async ({ world }) => {
  const { ana } = await world.family();
  const page = await world.open(ana, { path: "/family/medications" });
  await expect(button(page, "Adicionar remédio")).toBeVisible();
  await page.waitForLoadState("networkidle");
  await world.travel(8 * DAY);
  await link(page, "Histórico").click();
  await expect(page).toHaveURL("/login");
  await expect(page.getByRole("status").filter({ hasText: "Sua sessão terminou." })).toBeVisible();
  await logIn(page, ana.email, ana.password);
  await expect(page).toHaveURL("/family/history");
  await button(page, "Sair").click();
  await expect(page).toHaveURL("/login");
  await expect(page.getByText("Sua sessão terminou.")).toHaveCount(0);
});

test("sessão vencida volta para a entrada", async ({ world }) => {
  const { ana } = await world.family();
  const page = await world.open(ana);
  await expect(page.getByRole("heading", { name: "Lúcia", level: 1 })).toBeVisible();
  await page.goto("about:blank");
  await world.travel(8 * DAY);
  await page.goto("/family");
  await expect(page).toHaveURL("/login");
  await expect(page.getByRole("status").filter({ hasText: "Sua sessão terminou." })).toBeVisible();
});

test("conta nova com o Google entra de novo na mesma conta", async ({ world }) => {
  const answer = { sub: randomUUID(), email: `${randomUUID()}@example.com`, name: "Ana Google" };
  const page = await world.open(null);
  await fakeGoogle(page, answer);
  for (const path of ["/register", "/login"]) {
    await page.goto(path);
    await page.waitForFunction(() => "google" in window);
    await button(page, "Continuar com o Google").click();
    await expect(page).toHaveURL("/family");
    await link(page, "Perfil").click();
    await expect(page.getByText(answer.email)).toBeVisible();
    await button(page, "Sair").click();
    await expect(page).toHaveURL("/login");
  }
  expect(await world.sql(`select 1 from users where email = $1`, [answer.email])).toHaveLength(1);
});

test("Google com email de uma conta com senha pede a senha", async ({ world }) => {
  const ana = await world.account("Ana");
  const page = await world.open(null);
  await fakeGoogle(page, { sub: randomUUID(), email: ana.email, name: "Ana" });
  await page.goto("/login");
  await page.waitForFunction(() => "google" in window);
  await button(page, "Continuar com o Google").click();
  await expect(alert(page)).toHaveText("Você já tem uma conta com este email. Entre com sua senha.");
  await expect(page).toHaveURL("/login");
});

test("fechar a janela do Google deixa tentar de novo", async ({ world }) => {
  const page = await world.open(null);
  await fakeGoogle(page, { error: "access_denied" });
  await page.goto("/login");
  await page.waitForFunction(() => "google" in window);
  await button(page, "Continuar com o Google").click();
  await expect(button(page, "Continuar com o Google")).toBeEnabled();
  await expect(alert(page)).toHaveCount(0);
});

test("o cadastro começado volta preenchido, sem a concordância, até sair da conta", async ({ world }) => {
  const ana = await world.account("Ana");
  const page = await world.open(ana, { path: "/family/new-person" });
  const name = page.getByLabel("Nome da pessoa");
  await name.fill("Lúcia");
  await page.getByLabel(/^Você é o quê dela/).fill("Filha");
  await choosePlace(page, "Manaus", /^Manaus/);
  await page.getByRole("checkbox").check();
  await page.reload();
  await expect(page.getByRole("heading", { name: "Guardamos o que você já escreveu" })).toBeVisible();
  await expect(name).toHaveValue("Lúcia");
  await expect(page.getByLabel(/^Você é o quê dela/)).toHaveValue("Filha");
  await expect(page.getByRole("button", { name: "Não, em outro lugar", pressed: true })).toBeVisible();
  await expect(chosenPlace(page)).toContainText("Horário de Manaus");
  await expect(page.getByRole("checkbox")).not.toBeChecked();

  await button(page, "Começar de novo").click();
  await expect(name).toHaveValue("");
  await name.fill("Joana");
  await button(page, "Sair").click();
  await logIn(page, ana.email, ana.password);
  await expect(page).toHaveURL("/family");
  await link(page, "Cadastrar uma pessoa").click();
  await expect(name).toHaveValue("");
});

test("o rascunho do cadastro continua depois que a sessão vence e some em 7 dias", async ({ world }) => {
  const ana = await world.account("Ana");
  const page = await world.open(ana, { path: "/family/new-person" });
  const name = page.getByLabel("Nome da pessoa");
  await expect(name).toBeVisible();
  await page.waitForLoadState("networkidle");
  await world.travel(3 * DAY);
  await name.fill("Lúcia");
  await world.travel(5 * DAY);
  await page.reload();
  await expect(page).toHaveURL("/login");
  await logIn(page, ana.email, ana.password);
  await expect(page).toHaveURL("/family/new-person");
  await expect(name).toHaveValue("Lúcia");
  await world.travel(3 * DAY);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Cadastrar uma pessoa" })).toBeVisible();
  await expect(name).toHaveValue("");
});
