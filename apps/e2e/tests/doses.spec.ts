import type { Page } from "@playwright/test";
import type { CareDay } from "@seniorease/domain";
import { button, region } from "./support/screens";
import { expect, test } from "./support/test";
import { DAY, HOUR, MINUTE, settled } from "./support/world";

const attention = (page: Page) => region(page, "Precisa de atenção");

test("a pessoa confirma e a família vê quem confirmou e quando", async ({ world }) => {
  const { ana, lucia } = await world.family();
  await lucia.medication();
  const phone = await world.open(await lucia.phone());
  const family = await world.open(ana);
  await expect(region(family, "Hoje")).toContainText("Está na hora");

  await button(phone, "Já tomei").click();
  await expect(phone.getByRole("heading", { name: "Tudo certo!" })).toBeFocused();
  await expect(region(phone, "Tudo certo!")).toContainText("Você confirmou às 10h05.");
  await expect(region(phone, "Tudo certo!")).toContainText("Ana pode ver.");
  await expect(region(phone, "Tudo certo!")).toContainText("Se tocou sem querer, avise Ana.");

  await world.travel(MINUTE);
  await expect(region(family, "Hoje")).toContainText("Confirmado por Lúcia, 10h05");
  await expect(attention(family)).toContainText("Nenhum remédio esperando confirmação agora.");
  await family.goto("/family/history");
  await expect(family.getByText("Lúcia confirmou Losartana (10h)", { exact: true })).toBeVisible();
});

test("a família desfaz e a dose volta para não confirmada nos dois celulares", async ({ world }) => {
  const { ana, lucia } = await world.family();
  await lucia.medication({ times: ["08:00"] });
  const phone = await world.open(await lucia.phone());
  await expect(region(phone, "Losartana")).toContainText("Era às 8h. Não confirmado.");
  await button(phone, "Já tomei").click();
  await expect(phone.getByRole("heading", { name: "Tudo certo!" })).toBeVisible();
  await expect(button(phone, /desfazer/i)).toHaveCount(0);
  const family = await world.open(ana);
  await button(family, "Desfazer: Losartana, 8h").click();
  await expect(attention(family)).toContainText("8h, Losartana: não confirmado");
  await world.travel(MINUTE);
  await expect(button(phone, "Já tomei")).toBeVisible();
  await expect(phone.getByText("Tudo certo!")).toHaveCount(0);
  await family.goto("/family/history");
  await expect(family.getByText("Ana desfez a confirmação de Losartana (8h)")).toBeVisible();
});

test("o celular diz quem avisar e não oferece desfazer em nenhum momento", async ({ world }) => {
  const { ana, lucia } = await world.family();
  await (await world.account("Bia")).join(ana, lucia);
  await (await world.account("Caio")).join(ana, lucia, "responsible");
  await lucia.medication({ times: ["08:00", "10:00"] });
  const phone = await world.open(await lucia.phone());
  const undo = button(phone, /desfazer/i);
  await expect(button(phone, "Já tomei o das 8h")).toBeVisible();
  await expect(undo).toHaveCount(0);
  await button(phone, "Já tomei o das 8h").click();
  await expect(region(phone, "Tudo certo!")).toContainText("Se tocou sem querer, avise Ana ou Caio.");
  await expect(undo).toHaveCount(0);
  await button(phone, "Ver o próximo remédio").click();
  await expect(region(phone, "Já confirmados")).toContainText("Você confirmou às 10h05.");
  await expect(region(phone, "Já confirmados")).toContainText("Se tocou sem querer, avise Ana ou Caio.");
  await expect(undo).toHaveCount(0);
  await button(phone, "Já tomei").click();
  await expect(region(phone, "Tudo certo!")).toContainText("Losartana, das 10h");
  await expect(phone.getByText(/sem querer/)).toHaveCount(1);
  await phone.reload();
  await expect(region(phone, "Já confirmados").getByRole("listitem")).toHaveCount(2);
  await expect(undo).toHaveCount(0);
});

test("o toque logo depois de Ver o próximo remédio não confirma", async ({ world }) => {
  const { ana, lucia } = await world.family();
  await lucia.medication({ times: ["08:00", "10:00"] });
  const page = await world.open(await lucia.phone());
  await button(page, "Já tomei o das 8h").click();
  await button(page, "Ver o próximo remédio").click();
  await button(page, "Já tomei").dispatchEvent("click");
  await expect(page.getByText("Salvando...")).toHaveCount(0);
  expect((await ana.day(lucia)).doses.map(({ status }) => status)).toEqual(["confirmed", "now"]);
  await button(page, "Já tomei").click();
  await expect(region(page, "Tudo certo!")).toContainText("Losartana, das 10h");
});

test("Lembrar daqui a pouco avisa a família e não confirma", async ({ world }) => {
  const { ana, lucia } = await world.family();
  await lucia.medication();
  const phone = await world.open(await lucia.phone());
  const family = await world.open(ana);
  await settled(family);

  await button(phone, "Lembrar daqui a pouco").click();
  await expect(phone.getByRole("status")).toHaveText(
    "Tudo bem. Sua rede de apoio vai ver que você pediu mais tempo. Pedido feito às 10h05.",
  );
  await expect(button(phone, "Já tomei")).toBeEnabled();
  await expect(button(phone, "Lembrar daqui a pouco")).toHaveCount(0);
  await expect(phone.getByText("Se precisar de mais tempo, o botão volta às 10h15.")).toBeVisible();
  await expect(phone.getByRole("heading", { name: "Losartana" })).toBeFocused();
  await expect(phone.getByText(/tocar|alarme|despertador/i)).toHaveCount(0);
  await world.travel(MINUTE);
  await expect(attention(family)).toContainText("Pediu para lembrar daqui a pouco às 10h05");
  await expect(attention(family)).toContainText("está na hora");

  await world.travel(20 * MINUTE);
  await expect(async () => {
    await button(phone, "Lembrar daqui a pouco").click();
    await expect(phone.getByRole("status")).toContainText("Pedido feito às 10h26.", { timeout: 2_000 });
  }).toPass();
  await world.travel(MINUTE);
  await expect(attention(family)).toContainText("Pediu 2 vezes");
  await expect(attention(family)).toContainText("não confirmado");

  await button(phone, "Já tomei").click();
  await expect(phone.getByRole("heading", { name: "Tudo certo!" })).toBeVisible();
  await world.travel(MINUTE);
  await expect(attention(family)).not.toContainText("Pediu");
  const { events } = await ana.history(lucia);
  expect(events.slice(0, 3).map(({ type }) => type)).toEqual(["dose_confirmed", "dose_snoozed", "dose_snoozed"]);
});

test("um novo pedido de mais tempo só conta a partir de 9 minutos", async ({ world }) => {
  const { ana, lucia } = await world.family();
  await lucia.medication();
  const phone = await lucia.phone();
  const [dose] = (await ana.day(lucia)).doses;
  const { medicationId, scheduledFor } = dose!;
  const first = (await phone.dose("snooze", lucia, dose!)).body.doses[0]!.snooze!;
  const again = async (milliseconds: number) => {
    const at = new Date(Date.parse(first.lastAt) + milliseconds).toISOString();
    const day = await phone.ok<CareDay>("POST", `${lucia.path}/doses/snooze`, { medicationId, scheduledFor }, at);
    return day.doses[0]!.snooze!;
  };
  const snoozes = async () => (await ana.history(lucia)).events.filter(({ type }) => type === "dose_snoozed").length;

  expect(await again(MINUTE)).toEqual(first);
  expect(await again(9 * MINUTE - 1_000)).toEqual(first);
  await world.travel(9 * MINUTE);
  expect(await snoozes()).toBe(1);
  expect((await again(9 * MINUTE)).count).toBe(2);
  expect(await snoozes()).toBe(2);
});

test("pedidos de mais tempo repetidos no mesmo minuto contam uma vez", async ({ world }) => {
  const { ana, lucia } = await world.family();
  await lucia.medication();
  const phone = await lucia.phone();
  const [dose] = (await ana.day(lucia)).doses;
  const replies = await Promise.all([1, 2, 3, 4].map(() => phone.dose("snooze", lucia, dose!)));
  expect(replies.map(({ status }) => status)).toEqual([200, 200, 200, 200]);
  const [snoozed] = (await ana.day(lucia)).doses;
  expect(snoozed).toMatchObject({ status: "now", confirmedBy: null, snooze: { count: 1 } });
  expect(Date.parse(snoozed!.snooze!.until) - Date.parse(snoozed!.snooze!.lastAt)).toBe(10 * MINUTE);
});

test("Vou ver isso mostra quem vai ver e não confirma", async ({ world }) => {
  const { ana, lucia } = await world.family();
  const bia = await (await world.account("Bia")).join(ana, lucia);
  await lucia.medication({ times: ["08:00"] });
  const page = await world.open(bia);
  await button(page, "Vou ver isso: Losartana, 8h").click();
  await expect(attention(page)).toContainText("Quem vai ver isso: você, 10h05");
  await expect(attention(page)).toContainText("não confirmado");

  const family = await world.open(ana);
  await expect(attention(family)).toContainText("Quem vai ver isso: Bia, 10h05");
  const phone = await world.open(await lucia.phone());
  await expect(phone.getByText("Bia avisou que vai ver isso.")).toBeVisible();
  await expect(button(phone, "Já tomei")).toBeVisible();
  expect((await ana.day(lucia)).doses[0]).toMatchObject({ status: "unconfirmed", confirmedBy: null });
});

test("a família confirma no lugar da pessoa e o celular dela mostra", async ({ world }) => {
  const { ana, lucia } = await world.family();
  await lucia.medication({ times: ["08:00"] });
  const phone = await world.open(await lucia.phone());
  await expect(button(phone, "Já tomei")).toBeVisible();
  const family = await world.open(ana);
  await button(family, "Já tomou: Losartana, 8h").click();
  await expect(region(family, "Hoje")).toContainText("Confirmado por você, 10h05");

  await button(phone, "Já tomei").click();
  await expect(phone.getByRole("heading", { name: "Já estava confirmado" })).toBeVisible();
  await expect(phone.getByText("Ana confirmou às 10h05.")).toBeVisible();
  const { events } = await ana.history(lucia);
  expect(events.filter(({ type }) => type === "dose_confirmed")).toHaveLength(1);
});

test("duas pessoas confirmam ao mesmo tempo e fica um registro só", async ({ world }) => {
  const { ana, lucia } = await world.family();
  const bia = await (await world.account("Bia")).join(ana, lucia);
  await lucia.medication();
  const phone = await lucia.phone();
  const [dose] = (await ana.day(lucia)).doses;
  const replies = await Promise.all(
    [phone, ana, bia, phone, ana, bia, phone, ana, bia].map((session) => session.dose("confirm", lucia, dose!)),
  );
  expect(replies.map(({ status }) => status)).toEqual(Array(9).fill(200));
  const seen = new Set(replies.map(({ body }) => JSON.stringify(body.doses[0]?.confirmedBy)));
  expect(seen.size).toBe(1);
  const { events } = await ana.history(lucia);
  expect(events.filter(({ type }) => type === "dose_confirmed")).toHaveLength(1);
});

test("toque duplo em Já tomei confirma uma vez e não desfaz", async ({ world }) => {
  const { ana, lucia } = await world.family();
  await lucia.medication({ times: ["09:30", "10:00"] });
  const page = await world.open(await lucia.phone());
  const { x, y, width, height } = (await button(page, "Já tomei o das 9h30").boundingBox())!;
  await page.mouse.dblclick(x + width / 2, y + height / 2);
  await expect(page.getByRole("heading", { name: "Tudo certo!" })).toBeVisible();
  await page.mouse.click(x + width / 2, y + height / 2);
  expect((await ana.day(lucia)).doses.map(({ status }) => status)).toEqual(["confirmed", "now"]);
});

test("cada dose atrasada tem o próprio botão e a mais antiga vem primeiro", async ({ world }) => {
  const { ana, lucia } = await world.family();
  await lucia.medication({ times: ["08:00", "10:00"] });
  const page = await world.open(await lucia.phone());
  await expect(region(page, "Losartana")).toContainText("Era às 8h. Não confirmado.");
  await expect(region(page, "Losartana").getByRole("button", { name: "Já tomei o das 8h" })).toBeEnabled();
  await expect(button(page, /^Já tomei/)).toHaveCount(2);

  await region(page, "Falta confirmar também").getByRole("button", { name: "Já tomei o das 10h" }).click();
  await expect(region(page, "Tudo certo!")).toContainText("Losartana, das 10h");
  expect((await ana.day(lucia)).doses.map(({ status }) => status)).toEqual(["unconfirmed", "confirmed"]);
  await button(page, "Já tomei o das 8h").click();
  await expect(region(page, "Tudo certo!")).toContainText("Losartana, das 8h");
  expect((await ana.day(lucia)).doses.map(({ status }) => status)).toEqual(["confirmed", "confirmed"]);
});

test("a lista que muda embaixo do dedo não confirma o remédio errado", async ({ world }) => {
  const { ana, lucia } = await world.family();
  await lucia.medication({ times: ["08:00", "10:00"] });
  const page = await world.open(await lucia.phone());
  const { x, y, width, height } = (await button(page, "Já tomei o das 8h").boundingBox())!;
  const [eight] = (await ana.day(lucia)).doses;
  await ana.dose("confirm", lucia, eight!);

  await page.mouse.move(x + width / 2, y + height / 2);
  await page.mouse.down();
  await world.travel(MINUTE);
  await expect(button(page, "Já tomei")).toBeVisible();
  await page.mouse.up();
  await page.mouse.click(x + width / 2, y + height / 2);
  expect((await ana.day(lucia)).doses.map(({ status }) => status)).toEqual(["confirmed", "now"]);
  await expect(page.getByText("Salvando...")).toHaveCount(0);

  await button(page, "Já tomei").click();
  await expect(region(page, "Tudo certo!")).toContainText("Losartana, das 10h");
});

test("com vários remédios na mesma hora, o botão diz o nome de cada um", async ({ world }) => {
  const { ana, lucia } = await world.family();
  await lucia.medication({ name: "Losartana" });
  await lucia.medication({ name: "Metformina" });
  const page = await world.open(await lucia.phone());
  await button(page, "Já tomei Metformina das 10h").click();
  await expect(region(page, "Tudo certo!")).toContainText("Metformina");
  await button(page, "Ver o próximo remédio").click();
  await expect(page.getByRole("heading", { name: "Losartana" })).toBeFocused();
  await button(page, "Já tomei").click();
  await expect(region(page, "Tudo certo!")).toContainText("Losartana");
  await expect(button(page, "Ver o próximo remédio")).toHaveCount(0);
  expect((await ana.day(lucia)).doses.map(({ status }) => status)).toEqual(["confirmed", "confirmed"]);
});

test("a dose muda de estado no minuto certo", async ({ world }) => {
  const { ana, lucia } = await world.family();
  await lucia.medication({ times: ["12:00"] });
  const status = async () => (await ana.day(lucia)).doses[0]?.status;
  for (const [instant, expected] of [
    ["2027-03-10T11:59:50-03:00", "later"],
    ["2027-03-10T12:00:01-03:00", "now"],
    ["2027-03-10T12:14:50-03:00", "now"],
    ["2027-03-10T12:15:02-03:00", "unconfirmed"],
  ] as const) {
    await world.travelTo(instant);
    expect(await status(), instant).toBe(expected);
  }
});

test("só dá para confirmar horários reais de ontem, de hoje e da próxima hora", async ({ world }) => {
  const { ana, lucia } = await world.family();
  await lucia.medication({ times: ["10:00", "11:00", "11:10"] }, "2027-03-01T00:00:00-03:00");
  const phone = await lucia.phone();
  const [ten, eleven, later] = (await ana.day(lucia)).doses;
  const shifted = (milliseconds: number) => ({
    ...ten!,
    scheduledFor: new Date(Date.parse(ten!.scheduledFor) + milliseconds).toISOString(),
  });
  expect((await phone.dose("confirm", lucia, eleven!)).status).toBe(200);
  expect((await phone.dose("confirm", lucia, later!)).status).toBe(400);
  expect((await phone.dose("confirm", lucia, shifted(-DAY))).status).toBe(400);
  expect((await ana.dose("confirm", lucia, shifted(-DAY))).status).toBe(200);
  expect((await ana.dose("confirm", lucia, shifted(-2 * DAY))).status).toBe(400);
  expect((await phone.dose("confirm", lucia, shifted(MINUTE))).status).toBe(404);
  expect((await phone.dose("snooze", lucia, later!)).status).toBe(400);
  expect((await phone.dose("snooze", lucia, eleven!)).status).toBe(400);
  await phone.dose("confirm", lucia, ten!);
  expect((await phone.dose("snooze", lucia, ten!)).status).toBe(409);
  await world.travel(HOUR);
  expect((await ana.day(lucia)).doses.map(({ status }) => status)).toEqual(["confirmed", "confirmed", "later"]);
});

test("a pessoa pode confirmar 10 minutos antes, e a família e o alarme ficam sabendo", async ({ world }) => {
  const { ana, lucia } = await world.family();
  await lucia.medication({ times: ["10:20"] });
  const session = await lucia.phone();
  const phone = await world.open(session);
  await expect(phone.getByText("O próximo é às 10h20. Você pode confirmar 10 minutos antes.")).toBeVisible();
  await expect(button(phone, "Já tomei")).toHaveCount(0);

  await world.travel(6 * MINUTE);
  await expect(region(phone, "Losartana")).toContainText("Daqui a pouco, às 10h20");
  await expect(button(phone, "Lembrar daqui a pouco")).toHaveCount(0);
  await button(phone, "Já tomei").click();
  await expect(phone.getByRole("heading", { name: "Tudo certo!" })).toBeVisible();
  expect((await ana.day(lucia)).doses[0]).toMatchObject({ status: "confirmed", confirmedBy: { name: "Lúcia" } });
  expect((await session.alarms(lucia)).body.alarms[0]).toMatchObject({ time: "10:20", confirmed: true });
});
