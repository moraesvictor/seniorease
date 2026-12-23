import { randomUUID } from "node:crypto";
import type { Page } from "@playwright/test";
import { alert, button, link, logIn, signUp } from "./support/screens";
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
  await expect(alert(page)).toContainText("Não foi possível criar sua conta");
  await expect(page).toHaveURL("/register");
  await page.goto("/login");
  await logIn(page, ana.email, ana.password);
  await expect(page).toHaveURL("/family");
});

test("email repetido explica que a conta já existe", async ({ world }) => {
  const ana = await world.account("Ana");
  const page = await world.open(null, { path: "/register" });
  await signUp(page, "Ana", ana.email);
  await expect(alert(page)).toBeVisible();
  test.fail();
  await expect(alert(page)).toContainText(/já existe|já tem/i, { timeout: 1_000 });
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
  await expect(alert(page).or(page.getByRole("heading", { name: "Quem você vai ajudar?" }))).toBeVisible();
  test.fail();
  await expect(alert(page)).toHaveCount(0, { timeout: 1_000 });
});

test("entrar sem internet fala da internet e não da senha", async ({ world }) => {
  const ana = await world.account("Ana");
  const page = await world.open(null, { path: "/login" });
  await page.route("**/auth/login", (route) => route.abort("internetdisconnected"));
  await logIn(page, ana.email, ana.password);
  await expect(alert(page)).toBeVisible();
  test.fail();
  await expect(alert(page)).toContainText(/internet|conectar/i, { timeout: 1_000 });
});

test("sessão vencida volta para a entrada", async ({ world }) => {
  const { ana } = await world.family();
  const page = await world.open(ana);
  await expect(page.getByRole("heading", { name: "Lúcia", level: 1 })).toBeVisible();
  await world.travel(8 * DAY);
  await page.reload();
  await expect(page).toHaveURL("/login");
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
