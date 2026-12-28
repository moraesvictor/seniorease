import { alert, choosePlace, chosenPlace, button, link, region } from "./support/screens";
import { expect, test } from "./support/test";
import { MINUTE, settled } from "./support/world";

test.describe("perto da meia-noite", () => {
  test.use({ startAt: "2027-03-10T23:55:00-03:00" });

  test("o dia vira sozinho nas duas telas e a dose de ontem continua à vista da família", async ({ world }) => {
    const { ana, lucia } = await world.family();
    await lucia.medication({ times: ["08:00", "23:50"] });
    const phone = await world.open(await lucia.phone());
    const family = await world.open(ana);
    await expect(phone.getByText("Quarta, 10 de março")).toBeVisible();
    await expect(region(phone, "Losartana")).toContainText("Era às 8h. Não confirmado.");
    await expect(button(phone, "Já tomei o das 23h50")).toBeVisible();
    await settled(family);

    await world.travel(15 * MINUTE);
    await expect(phone.getByText("Quinta, 11 de março")).toBeVisible();
    await expect(region(phone, "Losartana")).toContainText("Ontem, 23h50. Não confirmado.");
    await expect(region(phone, "Depois")).toContainText("8h");
    await expect(region(family, "Precisa de atenção")).toContainText("Ontem, 23h50, Losartana: não confirmado");
    await expect(region(family, "Ontem").getByText("Não confirmado")).toHaveCount(2);
    await button(family, "Já tomou: Losartana, 23h50 de ontem").click();
    await expect(region(family, "Ontem")).toContainText("Confirmado por você, 11/03 às 0h10");
  });

  test("confirmar com a tela ainda no dia anterior vale para a dose certa", async ({ world }) => {
    const { ana, lucia } = await world.family();
    await lucia.medication({ times: ["23:50"] });
    const phone = await world.open(await lucia.phone());
    await expect(button(phone, "Já tomei")).toBeVisible();
    await phone.route("**/day", (route) => route.abort());
    await world.travel(6 * MINUTE);
    await button(phone, "Já tomei").click();
    await expect(phone.getByRole("heading", { name: "Tudo certo!" })).toBeVisible();
    expect((await ana.day(lucia, "2027-03-10")).doses[0]?.status).toBe("confirmed");
    expect((await ana.day(lucia)).doses[0]?.status).toBe("later");
  });

  test("a dose das 23h50 ainda pode ser confirmada no celular depois da meia-noite", async ({ world }) => {
    const { ana, lucia } = await world.family();
    await lucia.medication({ times: ["23:50"] });
    const phone = await world.open(await lucia.phone());
    await expect(button(phone, "Já tomei")).toBeVisible();
    await world.travel(6 * MINUTE);
    await expect(phone.getByText("Quinta, 11 de março")).toBeVisible();
    await expect(region(phone, "Losartana")).toContainText("Agora, 23h50 de ontem");
    await button(phone, "Já tomei").click();
    await expect(region(phone, "Tudo certo!")).toContainText("Losartana, ontem às 23h50");
    const family = await world.open(ana);
    await button(family, "Desfazer: Losartana, 23h50 de ontem").click();
    await expect(region(family, "Precisa de atenção")).toBeVisible();
    await expect.poll(async () => (await ana.day(lucia, "2027-03-10")).doses[0]?.confirmedBy).toBeNull();
    await world.travel(MINUTE);
    await expect(region(phone, "Losartana")).toContainText("Agora, 23h50 de ontem");
    await button(phone, "Já tomei").click();
    await expect(phone.getByRole("heading", { name: "Tudo certo!" })).toBeVisible();
    await phone.reload();
    await expect(region(phone, "Já confirmados")).toContainText("Ontem, 23h50");
    await expect(button(phone, /desfazer/i)).toHaveCount(0);
    expect((await ana.day(lucia, "2027-03-10")).doses[0]?.status).toBe("confirmed");
  });

  test("a dose de ontem fica 12 horas no celular, e o servidor aceita o mesmo", async ({ world }) => {
    const { ana, lucia } = await world.family();
    await lucia.medication({ times: ["08:00", "23:50"] });
    const session = await lucia.phone();
    const phone = await world.open(session);
    const [morning, night] = (await ana.day(lucia)).doses;
    await world.travelTo("2027-03-11T11:49:00-03:00");
    await expect(button(phone, "Já tomei o de ontem, 23h50")).toBeVisible();
    await expect(button(phone, "Já tomei o das 8h")).toBeVisible();
    await expect(button(phone, /ontem/)).toHaveCount(1);
    expect((await session.dose("confirm", lucia, morning!)).status).toBe(400);
    expect((await session.dose("confirm", lucia, night!)).status).toBe(200);
    expect((await session.dose("undo", lucia, night!)).status).toBe(403);
    expect((await ana.dose("undo", lucia, night!)).status).toBe(200);
    await world.travelTo("2027-03-11T11:51:00-03:00");
    await expect(phone.getByText(/ontem/i)).toHaveCount(0);
    expect((await session.dose("confirm", lucia, night!)).status).toBe(400);
    expect((await ana.dose("confirm", lucia, night!)).status).toBe(200);
  });

  test("remédio removido não continua pedindo a dose de ontem", async ({ world }) => {
    const { ana, lucia } = await world.family();
    const { id } = await lucia.medication({ times: ["23:50"] });
    const session = await lucia.phone();
    const [night] = (await ana.day(lucia)).doses;
    await world.travel(15 * MINUTE);
    await ana.ok("DELETE", `${lucia.path}/medications/${id}`);
    const phone = await world.open(session);
    await expect(phone.getByRole("heading", { name: "Nenhum remédio para hoje" })).toBeVisible();
    expect((await session.dose("confirm", lucia, night!)).status).toBe(400);
  });
});

test("o horário do remédio segue o fuso da pessoa, não o do celular da família", async ({ world }) => {
  const { ana, lucia } = await world.family();
  await ana.ok("PATCH", `${lucia.path}/time-zone`, { timeZone: "America/Manaus" });
  await lucia.medication({ times: ["09:00", "10:00"] });
  const phone = await world.open(await lucia.phone(), { timezoneId: "America/Manaus" });
  await expect(region(phone, "Losartana")).toContainText("Agora, 9h");
  await expect(region(phone, "Depois")).toContainText("10h");

  const family = await world.open(ana, { timezoneId: "Europe/Lisbon" });
  await button(family, "Já tomou: Losartana, 9h").click();
  await expect(region(family, "Hoje")).toContainText("Confirmado por você, 9h05");
  await family.goto("/family/history");
  await expect(family.getByText("Ana confirmou Losartana (9h) no lugar de Lúcia")).toBeVisible();
});

test("o dia da família muda na meia-noite da pessoa", async ({ world }) => {
  const { ana, lucia } = await world.family();
  await ana.ok("PATCH", `${lucia.path}/time-zone`, { timeZone: "Asia/Tokyo" });
  expect((await ana.day(lucia)).date).toBe("2027-03-10");
  await world.travelTo("2027-03-10T12:01:00-03:00");
  expect((await ana.day(lucia)).date).toBe("2027-03-11");
});

test.describe("no dia da mudança para o horário de verão", () => {
  test.use({ startAt: "2027-03-14T12:00:00-04:00" });

  test("um horário que não existe no relógio ainda aparece uma vez", async ({ world }) => {
    const { ana, lucia } = await world.family();
    await ana.ok("PATCH", `${lucia.path}/time-zone`, { timeZone: "America/New_York" });
    await lucia.medication({ times: ["02:30", "08:00"] });
    const { doses } = await ana.day(lucia);
    expect(doses.map(({ time, scheduledFor }) => [time, scheduledFor])).toEqual([
      ["02:30", "2027-03-14T07:30:00.000Z"],
      ["08:00", "2027-03-14T12:00:00.000Z"],
    ]);
  });
});

test("o cadastro já vem com o fuso de quem cadastra e deixa escolher outro", async ({ world }) => {
  const ana = await world.account("Ana");
  const page = await world.open(ana, { path: "/family/new-person", timezoneId: "America/Cuiaba" });
  await expect(page.getByRole("button", { name: "Sim, no mesmo", pressed: true })).toBeVisible();
  await expect(chosenPlace(page)).toHaveText("Horário de CuiabáIgual ao seuLá agora 9h05");
  await page.getByLabel("Nome da pessoa").fill("Lúcia");
  await page.getByLabel(/^Você é o quê dela/).fill("Filha");
  await page.getByRole("checkbox").check();
  await button(page, "Não, em outro lugar").click();
  await button(page, "Cadastrar e conectar o celular").click();
  await expect(alert(page)).toHaveText("Procure e escolha o lugar onde a pessoa mora.");
  await choosePlace(page, "Recife", /^Recife/);
  await expect(chosenPlace(page)).toHaveText("RecifeHorário do RecifeLá agora 10h05");
  await button(page, "Cadastrar e conectar o celular").click();
  await expect(page.getByRole("heading", { name: "Cadastro de Lúcia pronto" })).toBeVisible();
  await link(page, "Cadastrar remédios").click();
  await expect(page.getByText("As horas seguem o relógio de Lúcia: Horário do Recife.")).toBeVisible();
});

test("a busca de lugares mostra a hora de cada um e separa quem tem horas diferentes", async ({ world }) => {
  const { ana, lucia } = await world.family();
  const page = await world.open(ana, { path: "/family/time-zone" });
  await button(page, "Não, em outro lugar").click();
  const search = page.getByLabel("Em que cidade, estado ou país?");
  const results = page.getByRole("list", { name: "Lugares encontrados" }).getByRole("listitem");
  const expected: [string, string[]][] = [
    ["amazonas", ["Amazonas, maior parte", "9h05", "Amazonas, parte oeste", "8h05"]],
    ["acre", ["Acre", "8h05"]],
    ["noronha", ["Fernando de Noronha", "11h05"]],
    ["portugal", ["Portugal, continente e Madeira", "13h05", "Portugal, Açores", "12h05"]],
  ];
  for (const [text, places] of expected) {
    await search.fill(text);
    for (let index = 0; index < places.length; index += 2) {
      await expect(results.nth(index / 2)).toContainText(places[index]!);
      await expect(results.nth(index / 2)).toContainText(places[index + 1]!);
    }
  }
  await search.fill("lugar nenhum");
  await expect(page.getByText("Não achamos esse lugar. Procure pelo estado ou pelo país.")).toBeVisible();
  await choosePlace(page, "Acre", /^Acre/);
  await button(page, "Mudar horário").click();
  await expect(page.getByText("As horas seguem o relógio de Lúcia: Horário de Rio Branco.")).toBeVisible();
  expect((await ana.day(lucia)).timeZone).toBe("America/Rio_Branco");
});

test("mudar o fuso com uma dose esperando não repete, não perde e guarda o passado", async ({ world }) => {
  const { ana, lucia } = await world.family();
  await lucia.medication({ times: ["08:00", "09:30", "10:00", "20:00"] }, "2027-03-09T00:00:00-03:00");
  const session = await lucia.phone();
  const [eight] = (await ana.day(lucia)).doses;
  const [yesterday] = (await ana.day(lucia, "2027-03-09")).doses;
  await session.dose("confirm", lucia, eight!);
  await ana.dose("confirm", lucia, yesterday!);
  const before = await ana.day(lucia, "2027-03-09");
  const phone = await world.open(session, { timezoneId: "America/Manaus" });

  const page = await world.open(ana, { path: "/family/medications" });
  await link(page, "Mudar o horário do lugar").click();
  await expect(page.getByText("Hoje está assim: Horário de Brasília. É o mesmo horário que você.")).toBeVisible();
  await choosePlace(page, "Amazonas", /^Amazonas, maior parte/);
  await button(page, "Mudar horário").click();
  await expect(page.getByText("As horas seguem o relógio de Lúcia: Horário de Manaus.")).toBeVisible();

  const { doses } = await ana.day(lucia);
  expect(doses.map(({ time, status, scheduledFor }) => [time, status, scheduledFor.slice(0, 16)])).toEqual([
    ["08:00", "confirmed", "2027-03-10T11:00"],
    ["09:30", "later", "2027-03-10T13:30"],
    ["10:00", "later", "2027-03-10T14:00"],
    ["20:00", "later", "2027-03-11T00:00"],
  ]);
  expect((await ana.day(lucia, "2027-03-09")).doses).toEqual(before.doses);

  await world.travel(MINUTE);
  await expect(phone.getByText("O próximo é às 9h30.")).toBeVisible();
  await expect(region(phone, "Já confirmados")).toContainText("Você confirmou às 10h05.");
  await world.travelTo("2027-03-10T11:01:00-03:00");
  await expect(button(phone, "Já tomei o das 10h")).toBeVisible();
  await button(phone, "Já tomei o das 9h30").click();
  await expect(region(phone, "Tudo certo!")).toContainText("Você confirmou às 10h01.");

  await page.goto("/family/history");
  await expect(page.locator("main ol > li").filter({ hasText: "Lúcia confirmou Losartana (8h)" })).toContainText("10h05");
  await expect(page.locator("main ol > li").filter({ hasText: "Ana mudou o horário de Lúcia" })).toContainText(
    "9h05Ana mudou o horário de Lúcia para: Horário de Manaus",
  );
});

test("fuso errado corrigido em seguida deixa o dia como era", async ({ world }) => {
  const { ana, lucia } = await world.family();
  await lucia.medication({ times: ["08:00", "20:00"] });
  const before = await ana.day(lucia);
  for (const timeZone of ["Asia/Tokyo", "America/Manaus", "America/Sao_Paulo"]) {
    await ana.ok("PATCH", `${lucia.path}/time-zone`, { timeZone });
    await world.travel(MINUTE);
  }
  expect((await ana.day(lucia)).doses).toEqual(before.doses);
  await ana.ok("PATCH", `${lucia.path}/time-zone`, { timeZone: "America/Sao_Paulo" });
  const { events } = await ana.history(lucia);
  expect(events.filter(({ type }) => type === "time_zone_changed")).toHaveLength(3);
  for (const timeZone of ["Marte", "UTC", "", null]) {
    expect((await ana.send("PATCH", `${lucia.path}/time-zone`, { timeZone })).status).toBe(400);
  }
});
