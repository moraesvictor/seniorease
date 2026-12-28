import { randomInt, randomUUID } from "node:crypto";
import { alert, logIn } from "./support/screens";
import { expect, test } from "./support/test";
import { API_URL, MINUTE, WEB_URL, type World } from "./support/world";

test.use({ startAt: "2028-03-10T10:05:00-03:00" });

const WAIT = "Muitas tentativas seguidas. Espere 15 minutos e tente de novo.";
const otherPlace = () => `172.${randomInt(256)}.${randomInt(256)}.${randomInt(1, 255)}`;

async function post(world: World, path: string, body: unknown, address = world.address, token?: string) {
  const response = await fetch(`${API_URL}${path}`, {
    method: "POST",
    headers: {
      ...world.headers(),
      "content-type": "application/json",
      "x-forwarded-for": address,
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(body),
  });
  const { message } = (await response.json()) as { message?: string };
  return { status: response.status, message };
}

async function wrongPasswords(world: World, email: string, times: number, address?: string) {
  const answers = [];
  for (let done = 0; done < times; done += 1) {
    answers.push(await post(world, "/auth/login", { email, password: "senha-errada" }, address));
  }
  return answers;
}

test("depois de muitas senhas erradas a tela pede para esperar e depois deixa entrar", async ({ world }) => {
  const ana = await world.account("Ana");
  await wrongPasswords(world, ana.email, 10);
  const page = await world.open(null, { path: "/login" });
  await logIn(page, ana.email, ana.password);
  await expect(alert(page)).toHaveText(WAIT);
  await world.travel(16 * MINUTE);
  await logIn(page, ana.email, ana.password);
  await expect(page).toHaveURL("/family");
});

test("email com e sem conta recebem as mesmas respostas", async ({ world }) => {
  const ana = await world.account("Ana");
  const known = await wrongPasswords(world, ana.email, 11);
  const unknown = await wrongPasswords(world, `${randomUUID()}@example.com`, 11);
  expect(known).toEqual(unknown);
  expect(known.map(({ status }) => status)).toEqual([...Array(10).fill(401), 429]);
});

test("senhas erradas em outros lugares não atrapalham quem já entrou daqui", async ({ world }) => {
  const ana = await world.account("Ana");
  for (let place = 0; place < 4; place += 1) await wrongPasswords(world, ana.email, 10, otherPlace());
  const right = { email: ana.email, password: ana.password };
  expect((await post(world, "/auth/login", right, otherPlace())).message).toBe(
    "Muitas tentativas seguidas. Espere 5 minutos e tente de novo.",
  );
  const page = await world.open(null, { path: "/login" });
  await logIn(page, ana.email, ana.password);
  await expect(page).toHaveURL("/family");
});

test("entrar certo recomeça a contagem", async ({ world }) => {
  const ana = await world.account("Ana");
  for (let round = 0; round < 3; round += 1) {
    await wrongPasswords(world, ana.email, 9);
    expect((await post(world, "/auth/login", { email: ana.email, password: ana.password })).status).toBe(201);
  }
});

test("muitas contas novas no mesmo lugar pedem para esperar", async ({ world }) => {
  const register = () =>
    post(world, "/auth/register", { name: "Ana", email: `${randomUUID()}@example.com`, password: "senha-ficticia" });
  const statuses = [];
  for (let done = 0; done < 21; done += 1) statuses.push((await register()).status);
  expect(statuses).toEqual([...Array(20).fill(201), 429]);
});

test("códigos errados em um lugar não param o celular de outra família", async ({ world }) => {
  const { lucia } = await world.family();
  const place = otherPlace();
  const statuses = [];
  for (let done = 0; done < 21; done += 1) {
    const answer = await post(world, "/care/devices/pair/preview", { code: "ABCDEFGH" }, `${otherPlace()}, ${place}`);
    statuses.push(answer.status);
  }
  expect(statuses).toEqual([...Array(20).fill(400), 429]);
  await lucia.phone();
});

test("textos vazios ou longos demais são recusados com uma explicação", async ({ world }) => {
  const ana = await world.account("Ana");
  const account = { name: "Ana", email: `${randomUUID()}@example.com`, password: "senha-ficticia" };
  for (const name of ["   ", "\u0000\u0000", "a".repeat(5000)]) {
    expect((await post(world, "/auth/register", { ...account, name })).status).toBe(400);
  }
  const task = { title: "Caminhar", stepInstructions: ["Calçar o tênis"] };
  const create = (change: object) => post(world, "/tasks", { ...task, ...change }, world.address, ana.token!);
  for (const change of [
    { title: " " },
    { title: "\u0000" },
    { title: "a".repeat(90_000) },
    { stepInstructions: [""] },
    { stepInstructions: ["a".repeat(301)] },
  ]) {
    expect((await create(change)).status, JSON.stringify(change).slice(0, 60)).toBe(400);
  }
  expect((await create({ title: "Cami\u0000nhar" })).status).toBe(201);
  expect(await ana.ok<{ title: string }[]>("GET", "/tasks")).toMatchObject([{ title: "Caminhar" }]);
  expect((await ana.send("DELETE", "/tasks/%00")).status).toBe(404);
});

test("site e API respondem com os cabeçalhos combinados", async ({ world }) => {
  for (const url of [`${WEB_URL}/login`, `${WEB_URL}/nao-existe`, `${API_URL}/care/me`]) {
    const { headers } = await fetch(url);
    expect(headers.get("content-security-policy"), url).toContain("frame-ancestors 'none'");
    expect(headers.get("x-content-type-options")).toBe("nosniff");
    expect(headers.get("x-frame-options")).toBe("DENY");
    expect(headers.get("referrer-policy")).toBeTruthy();
    expect(headers.has("x-powered-by")).toBe(false);
  }
  const page = await world.open(null, { path: "/nao-existe" });
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Esta página não existe");
  await page.goto("/login");
  expect(await page.evaluate(() => [...document.fonts].some(({ status }) => status === "loaded"))).toBe(true);
});
