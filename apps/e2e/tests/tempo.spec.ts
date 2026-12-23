import { button, region } from "./support/screens";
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
    await expect(region(phone, "Losartana")).toContainText("Agora, 23h50");
    await settled(family);

    await world.travel(15 * MINUTE);
    await expect(phone.getByText("Quinta, 11 de março")).toBeVisible();
    await expect(phone.getByText("O próximo é às 8h.")).toBeVisible();
    await expect(region(family, "Precisa de atenção")).toContainText("Ontem, 23h50, Losartana: não confirmado");
    await expect(region(family, "Ontem").getByText("Não confirmado")).toHaveCount(2);
    await button(family, "Já tomou: Losartana, 23h50").click();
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
    const { lucia } = await world.family();
    await lucia.medication({ times: ["23:50"] });
    const phone = await world.open(await lucia.phone());
    await expect(button(phone, "Já tomei")).toBeVisible();
    await world.travel(6 * MINUTE);
    await expect(phone.getByText("Quinta, 11 de março")).toBeVisible();
    test.fail();
    await expect(button(phone, "Já tomei")).toBeVisible({ timeout: 1_000 });
  });
});

test("o horário do remédio segue o fuso da pessoa, não o do celular da família", async ({ world }) => {
  const { ana, lucia } = await world.family();
  await world.sql(`update users set "timeZone" = 'America/Manaus' where id = $1`, [lucia.id]);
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
  await world.sql(`update users set "timeZone" = 'Asia/Tokyo' where id = $1`, [lucia.id]);
  expect((await ana.day(lucia)).date).toBe("2027-03-10");
  await world.travelTo("2027-03-10T12:01:00-03:00");
  expect((await ana.day(lucia)).date).toBe("2027-03-11");
});

test.describe("no dia da mudança para o horário de verão", () => {
  test.use({ startAt: "2027-03-14T12:00:00-04:00" });

  test("um horário que não existe no relógio ainda aparece uma vez", async ({ world }) => {
    const { ana, lucia } = await world.family();
    await world.sql(`update users set "timeZone" = 'America/New_York' where id = $1`, [lucia.id]);
    await lucia.medication({ times: ["02:30", "08:00"] });
    const { doses } = await ana.day(lucia);
    expect(doses.map(({ time, scheduledFor }) => [time, scheduledFor])).toEqual([
      ["02:30", "2027-03-14T07:30:00.000Z"],
      ["08:00", "2027-03-14T12:00:00.000Z"],
    ]);
  });
});
