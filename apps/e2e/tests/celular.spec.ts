import jsQR from "jsqr";
import { PNG } from "pngjs";
import { alert, button, link, readCode, region } from "./support/screens";
import { expect, test } from "./support/test";
import { DAY, MINUTE, settled, WEB_URL } from "./support/world";

const INVALID = /Este código não funciona/;

test("cadastrar a pessoa e conectar o celular dela com o código digitado", async ({ world }) => {
  const ana = await world.open(await world.account("Ana"));
  await link(ana, "Cadastrar uma pessoa").click();
  await ana.getByLabel("Nome da pessoa").fill("Lúcia");
  await ana.getByLabel(/^Você é o quê dela/).fill("Filha");
  await button(ana, "Cadastrar e conectar o celular").click();
  await expect(alert(ana)).toHaveText("Converse com a pessoa e marque que ela sabe e concorda.");
  await ana.getByRole("checkbox").check();
  await button(ana, "Cadastrar e conectar o celular").click();
  await expect(ana.getByRole("heading", { name: "Cadastro de Lúcia pronto" })).toBeFocused();
  const code = await readCode(ana);

  const lucia = await world.open(null);
  await link(lucia, /^Idoso/).click();
  await lucia.getByLabel("Código de 8 letras e números").fill(` ${code.slice(0, 4).toLowerCase()}-${code.slice(4)} `);
  await button(lucia, "Continuar").click();
  await expect(lucia.getByRole("heading", { name: "Este celular é de Lúcia?" })).toBeFocused();
  await button(lucia, "Sim, conectar").click();
  await expect(lucia).toHaveURL("/today");
  await expect(lucia.getByRole("heading", { name: "Nenhum remédio para hoje" })).toBeVisible();

  await world.travel(MINUTE);
  await expect(ana.getByRole("heading", { name: "Celular conectado" })).toBeVisible();
});

test("o QR code abre a confirmação com o nome da pessoa", async ({ world }) => {
  const { ana, lucia } = await world.family();
  const family = await world.open(ana, { path: "/family/device" });
  await button(family, "Criar código").click();
  const code = await readCode(family);
  const { data, width, height } = PNG.sync.read(await family.locator(".fam-qr svg").screenshot());
  const address = jsQR(new Uint8ClampedArray(data), width, height)?.data;
  expect(address).toBe(`${WEB_URL}/pair#${code}`);

  const phone = await world.open(null, { path: address });
  await expect(phone.getByRole("heading", { name: `Este celular é de ${lucia.name}?` })).toBeVisible();
  await expect(phone).toHaveURL("/pair");
  await button(phone, "Sim, conectar").click();
  await expect(phone).toHaveURL("/today");
  await phone.reload();
  await expect(phone.getByRole("heading", { name: "Hoje", exact: true })).toBeVisible();
});

test("código errado, vencido, usado e trocado mostram a mesma mensagem", async ({ world }) => {
  const { lucia } = await world.family();
  const page = await world.open(null, { path: "/pair" });
  const tryCode = async (code: string) => {
    await page.getByLabel("Código de 8 letras e números").fill(code);
    await button(page, "Continuar").click();
    await expect(alert(page)).toHaveText(INVALID);
    await page.reload();
  };

  await tryCode("ZZZZZZZZ");
  const replaced = await lucia.pairingCode();
  const current = await lucia.pairingCode();
  await tryCode(replaced);
  await page.getByLabel("Código de 8 letras e números").fill(current);
  await button(page, "Continuar").click();
  await button(page, "Sim, conectar").click();
  await expect(page).toHaveURL("/today");
  await page.goto("/pair");
  await tryCode(current);
  const expired = await lucia.pairingCode();
  await world.travel(15 * MINUTE + 1_000);
  await tryCode(expired);
});

test("código com letras a menos não chega ao servidor", async ({ world }) => {
  const page = await world.open(null, { path: "/pair" });
  let requests = 0;
  page.on("request", (request) => {
    if (request.url().includes("/devices/pair")) requests += 1;
  });
  await page.getByLabel("Código de 8 letras e números").fill("ABC");
  await button(page, "Continuar").click();
  await expect(alert(page)).toHaveText("O código tem 8 letras e números. Confira e digite de novo.");
  expect(requests).toBe(0);
});

test("dois celulares com o mesmo código: só um conecta", async ({ world }) => {
  const { ana, lucia } = await world.family();
  const code = await lucia.pairingCode();
  const replies = await Promise.all([1, 2, 3].map(() => ana.send("POST", "/care/devices/pair", { code })));
  expect(replies.map(({ status }) => status).sort()).toEqual([200, 400, 400]);
  expect(await ana.ok("GET", `${lucia.path}/devices`)).toHaveLength(1);
});

test("Não é não conecta, não mostra os dados, e o mesmo código serve no celular certo", async ({ world }) => {
  const { ana, lucia } = await world.family();
  const code = await lucia.pairingCode();
  const wrong = await world.open(null, { path: `/pair#${code}` });
  await button(wrong, "Não é").click();
  await expect(alert(wrong)).toHaveText(
    "Este celular não foi conectado. O mesmo código ainda serve: use no celular da pessoa certa antes de ele vencer.",
  );
  await expect(wrong.getByLabel("Código de 8 letras e números")).toHaveValue("");
  expect(await ana.ok("GET", `${lucia.path}/devices`)).toEqual([]);
  await wrong.goto("/today");
  await expect(wrong).toHaveURL("/login");

  const right = await world.open(null, { path: `/pair#${code}` });
  await button(right, "Sim, conectar").click();
  await expect(right).toHaveURL("/today");
  expect(await ana.ok("GET", `${lucia.path}/devices`)).toHaveLength(1);
});

test("celular desconectado para na hora e conecta de novo", async ({ world }) => {
  const { ana, lucia } = await world.family();
  await lucia.medication();
  const phone = await world.open(await lucia.phone());
  await expect(button(phone, "Já tomei")).toBeVisible();

  const family = await world.open(ana, { path: "/family/device" });
  await button(family, /^Desconectar/).click();
  await family.getByRole("alertdialog").getByRole("button", { name: "Desconectar" }).click();
  await expect(family.getByText("Nenhum celular conectado.")).toBeVisible();

  await button(phone, "Já tomei").click();
  await expect(phone.getByRole("heading", { name: "Este celular precisa ser conectado de novo" })).toBeVisible();
  await expect(phone.getByText("Losartana")).toHaveCount(0);
  expect((await ana.day(lucia)).doses[0]?.status).toBe("now");

  await link(phone, "Digitar o código").click();
  await phone.getByLabel("Código de 8 letras e números").fill(await lucia.pairingCode());
  await button(phone, "Continuar").click();
  await button(phone, "Sim, conectar").click();
  await expect(button(phone, "Já tomei")).toBeVisible();
});

test("o celular da pessoa continua conectado depois de meses", async ({ world }) => {
  const { lucia } = await world.family();
  const phone = await lucia.phone();
  await world.travel(300 * DAY);
  expect((await phone.send("GET", "/care/me")).status).toBe(200);
  await world.travel(70 * DAY);
  const page = await world.open(phone);
  await expect(page.getByRole("heading", { name: "Este celular precisa ser conectado de novo" })).toBeVisible();
});

test("o celular conectado sempre abre em Hoje", async ({ world }) => {
  const { lucia } = await world.family();
  const page = await world.open(await lucia.phone());
  for (const path of ["/", "/family", "/family/medications", "/family/network", "/family/history", "/tasks", "/profile"]) {
    await page.goto(path);
    await expect(page).toHaveURL("/today");
    await settled(page);
    await expect(page.getByRole("heading", { name: "Hoje", exact: true })).toBeVisible();
  }
  await expect(page.getByRole("navigation")).toHaveCount(0);
  await expect(button(page, "Sair")).toHaveCount(0);
});

test("fechar antes de conectar não perde o caminho: o aviso leva a um código novo", async ({ world }) => {
  const account = await world.account("Ana");
  const first = await world.open(account, { path: "/family/new-person" });
  await first.getByLabel("Nome da pessoa").fill("Lúcia");
  await first.getByLabel(/^Você é o quê dela/).fill("Filha");
  await first.getByRole("checkbox").check();
  await button(first, "Cadastrar e conectar o celular").click();
  await expect(first.getByText(/O cadastro já está salvo/)).toBeVisible();
  const lost = await readCode(first);
  await first.close();

  const family = await world.open(account);
  const notice = region(family, "O celular de Lúcia ainda não está conectado");
  await notice.getByRole("link", { name: "Conectar agora" }).click();
  await expect(family).toHaveURL("/family/device");
  await button(family, "Criar código").click();
  await expect(family.getByText(new URL(WEB_URL).host, { exact: true })).toBeVisible();
  const code = await readCode(family);
  expect(code).not.toBe(lost);

  const phone = await world.open(null, { path: `/pair#${code}` });
  await button(phone, "Sim, conectar").click();
  await expect(phone).toHaveURL("/today");
  await world.travel(MINUTE);
  await expect(family.getByRole("heading", { name: "Celular conectado" })).toBeVisible();
  await link(family, "Hoje").click();
  await expect(region(family, "Hoje")).toBeVisible();
  await settled(family);
  await expect(notice).toHaveCount(0);
});

test("a falha ao buscar os celulares não mostra aviso nem atrapalha os remédios", async ({ world }) => {
  const { ana, lucia } = await world.family();
  await lucia.medication({ times: ["08:00"] });
  const page = await world.open(ana, { path: "/family/medications" });
  await page.route("**/devices", (route) => route.fulfill({ status: 503, json: { message: "x" } }));
  const failed = page.waitForResponse("**/devices");
  await link(page, "Hoje").click();
  await failed;
  await expect(button(page, "Já tomou: Losartana, 8h")).toBeVisible();
  await expect(page.getByText(/ainda não está conectado/)).toHaveCount(0);
  await expect(alert(page)).toHaveCount(0);
});

test("trocar de celular: desconecta o antigo e conecta o novo na mesma tela", async ({ world }) => {
  const { ana, lucia } = await world.family();
  const old = await lucia.phone();
  const family = await world.open(ana, { path: "/family/device" });
  await expect(family.getByText(/^Para trocar de celular, desconecte este/)).toBeVisible();
  await expect(button(family, "Criar código")).toHaveCount(0);
  await button(family, /^Desconectar/).click();
  await family.getByRole("alertdialog").getByRole("button", { name: "Desconectar" }).click();
  await button(family, "Criar código").click();
  const code = await readCode(family);
  expect((await old.send("GET", "/care/me")).status).toBe(401);

  const phone = await world.open(null, { path: `/pair#${code}` });
  await button(phone, "Sim, conectar").click();
  await expect(phone).toHaveURL("/today");
  await world.travel(MINUTE);
  await expect(family.getByRole("heading", { name: "Celular conectado" })).toBeFocused();
  await expect(family.getByText(/já mostra o dia de Lúcia/)).toBeVisible();
  await expect(button(family, /^Desconectar/)).toHaveCount(1);
  await expect(button(family, /código|^Conectar/)).toHaveCount(0);
  expect(await ana.ok("GET", `${lucia.path}/devices`)).toHaveLength(1);
});

test("quem já tem dois celulares vê os dois e desconecta cada um", async ({ world }) => {
  const { ana, lucia } = await world.family();
  await lucia.phone();
  await lucia.phone();
  const page = await world.open(ana, { path: "/family/person" });
  await link(page, "Desconectar celulares").click();
  await expect(page.getByRole("heading", { name: "Celulares conectados" })).toBeVisible();
  for (const left of [1, 0]) {
    await button(page, /^Desconectar/).first().click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Desconectar" }).click();
    await expect(button(page, /^Desconectar/)).toHaveCount(left);
    await expect(button(page, "Criar código")).toHaveCount(left === 0 ? 1 : 0);
  }
  expect(await ana.ok("GET", `${lucia.path}/devices`)).toEqual([]);
});
