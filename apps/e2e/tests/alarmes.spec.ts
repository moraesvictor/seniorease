import { expect, test } from "./support/test";
import { DAY, HOUR, MINUTE } from "./support/world";

const iso = (instant: string, milliseconds = 0) => new Date(Date.parse(instant) + milliseconds).toISOString();
const TOUCH = iso("2027-03-10T10:05:00-03:00");

test("só o celular da própria pessoa recebe os alarmes", async ({ world }) => {
  const { ana, lucia } = await world.family();
  const jorge = await ana.addPerson("Jorge");
  await lucia.medication();
  const phone = await lucia.phone();
  const other = await jorge.phone();
  const helper = await (await world.account("Bia")).join(ana, lucia);

  const { status, body } = await phone.alarms(lucia);
  expect(status).toBe(200);
  expect(body).toMatchObject({ personId: lucia.id, personName: "Lúcia", timeZone: "America/Sao_Paulo" });
  expect((await other.alarms(lucia)).status).toBe(404);
  expect((await ana.alarms(lucia)).status).toBe(403);
  expect((await helper.alarms(lucia)).status).toBe(403);

  const [device] = await ana.ok<{ id: string }[]>("GET", `${lucia.path}/devices`);
  await ana.ok("DELETE", `${lucia.path}/devices/${device!.id}`);
  expect((await phone.alarms(lucia)).status).toBe(401);
  expect((await phone.taken(lucia, body.alarms[0]!, TOUCH)).status).toBe(401);
});

test("quantidade de dias: 7 sem informar, de 1 a 14, e nada fora disso", async ({ world }) => {
  const { lucia } = await world.family();
  await lucia.medication();
  const phone = await lucia.phone();
  expect((await phone.alarms(lucia)).body.alarms).toHaveLength(8);
  expect((await phone.alarms(lucia, 1)).body.alarms).toHaveLength(2);
  expect((await phone.alarms(lucia, 14)).body.alarms).toHaveLength(15);
  for (const days of [0, 15, -1, 1.5, "abc", "", "7&days=8"]) {
    expect((await phone.alarms(lucia, days)).status, String(days)).toBe(400);
  }
});

test("sete dias atravessando o horário de verão mantêm a hora do relógio", async ({ world }) => {
  const { ana, lucia } = await world.family();
  await ana.ok("PATCH", `${lucia.path}/time-zone`, { timeZone: "America/New_York" });
  await lucia.medication({ times: ["02:30", "20:00"] });
  const { body } = await (await lucia.phone()).alarms(lucia);
  const at = (time: string) => body.alarms.filter((alarm) => alarm.time === time).map(({ scheduledFor }) => scheduledFor);
  expect(at("20:00").slice(2, 5)).toEqual(["2027-03-13T01:00:00.000Z", "2027-03-14T01:00:00.000Z", "2027-03-15T00:00:00.000Z"]);
  expect(at("02:30").slice(3, 6)).toEqual(["2027-03-13T07:30:00.000Z", "2027-03-14T07:30:00.000Z", "2027-03-15T06:30:00.000Z"]);
  expect(body.alarms).toHaveLength(16);
  expect(body.until).toBe("2027-03-18T04:00:00.000Z");
  const order = body.alarms.map(({ scheduledFor }) => scheduledFor);
  expect(order).toEqual([...order].sort());
});

test("os alarmes seguem os dias da semana, a mudança e a remoção do remédio", async ({ world }) => {
  const { ana, lucia } = await world.family();
  const { id } = await lucia.medication({ times: ["08:00", "20:00"], weekdays: [3, 5] });
  const gone = await lucia.medication({ name: "Metformina", times: ["21:00"] });
  const phone = await lucia.phone();
  await ana.ok("PUT", `${lucia.path}/medications/${id}`, {
    name: "Losartana",
    instructions: "2 comprimidos",
    times: ["19:00"],
    weekdays: [3, 5],
  });
  await ana.ok("DELETE", `${lucia.path}/medications/${gone.id}`);
  const { alarms } = (await phone.alarms(lucia)).body;
  expect(alarms.map(({ scheduledFor, time, instructions }) => [scheduledFor.slice(0, 10), time, instructions])).toEqual([
    ["2027-03-10", "08:00", "1 comprimido"],
    ["2027-03-10", "19:00", "2 comprimidos"],
    ["2027-03-12", "19:00", "2 comprimidos"],
    ["2027-03-17", "19:00", "2 comprimidos"],
  ]);
});

test.describe("depois da meia-noite", () => {
  test.use({ startAt: "2027-03-10T23:55:00-03:00" });

  test("a dose de ontem fica nos alarmes enquanto ainda pode ser confirmada", async ({ world }) => {
    const { lucia } = await world.family();
    await lucia.medication({ times: ["08:00", "23:50"] });
    const phone = await lucia.phone();
    const first = async () => (await phone.alarms(lucia, 1)).body.alarms[0]!.scheduledFor;
    await world.travelTo("2027-03-11T11:49:00-03:00");
    expect(await first()).toBe(iso("2027-03-10T23:50:00-03:00"));
    await world.travelTo("2027-03-11T11:51:00-03:00");
    expect(await first()).toBe(iso("2027-03-11T08:00:00-03:00"));
  });
});

test("o alarme mostra o que já foi confirmado e o que foi adiado", async ({ world }) => {
  const { lucia } = await world.family();
  await lucia.medication({ times: ["09:30", "10:00"] });
  const phone = await lucia.phone();
  const [first, second] = (await phone.alarms(lucia)).body.alarms;
  expect(first).toMatchObject({ confirmed: false, snoozedUntil: null });
  await phone.dose("snooze", lucia, first!);
  await phone.dose("confirm", lucia, second!);
  const [snoozed, confirmed] = (await phone.alarms(lucia)).body.alarms;
  expect(snoozed!.confirmed).toBe(false);
  expect(Math.abs(Date.parse(snoozed!.snoozedUntil!) - world.now() - 10 * MINUTE)).toBeLessThan(MINUTE);
  expect(confirmed).toMatchObject({ confirmed: true, snoozedUntil: null });
});

test("o alarme adiado só muda de hora quando um novo pedido conta", async ({ world }) => {
  const { lucia } = await world.family();
  await lucia.medication();
  const phone = await lucia.phone();
  const [dose] = (await phone.alarms(lucia)).body.alarms;
  const snooze = async () => {
    await phone.dose("snooze", lucia, dose!);
    return Date.parse((await phone.alarms(lucia)).body.alarms[0]!.snoozedUntil!);
  };
  const first = await snooze();
  await world.travel(8 * MINUTE);
  expect(await snooze()).toBe(first);
  await world.travel(MINUTE);
  expect(await snooze()).toBeGreaterThanOrEqual(first + 9 * MINUTE);
  await phone.taken(lucia, dose!, new Date(world.now()).toISOString());
  expect((await phone.alarms(lucia)).body.alarms[0]).toMatchObject({ confirmed: true, snoozedUntil: null });
});

test("a confirmação que chegou do celular só é desfeita por quem é responsável, e não volta", async ({ world }) => {
  const { ana, lucia } = await world.family();
  await lucia.medication();
  const bia = await (await world.account("Bia")).join(ana, lucia);
  const phone = await lucia.phone();
  const [dose] = (await phone.alarms(lucia)).body.alarms;
  await phone.taken(lucia, dose!, TOUCH);
  await world.travel(10 * MINUTE);
  expect((await bia.dose("undo", lucia, dose!)).status).toBe(403);
  expect((await phone.dose("undo", lucia, dose!)).status).toBe(403);
  expect((await ana.day(lucia)).doses[0]!.confirmedBy).toMatchObject({ userId: lucia.id, at: TOUCH });
  expect((await ana.dose("undo", lucia, dose!)).status).toBe(200);
  expect((await phone.taken(lucia, dose!, TOUCH)).status).toBe(200);
  expect((await ana.day(lucia)).doses[0]!.confirmedBy).toBeNull();
});

test("o toque sem internet chega dias depois com a hora certa, e a família vê que demorou", async ({ world }) => {
  const { ana, lucia } = await world.family();
  await lucia.medication();
  const phone = await lucia.phone();
  const [dose] = (await phone.alarms(lucia)).body.alarms;
  await world.travel(3 * DAY);
  expect((await phone.dose("confirm", lucia, dose!)).status).toBe(400);

  const replies = await Promise.all([1, 2, 3].map(() => phone.taken(lucia, dose!, TOUCH)));
  expect(replies.map(({ status }) => status)).toEqual([200, 200, 200]);
  expect((await phone.taken(lucia, dose!, iso(TOUCH, HOUR))).status).toBe(200);
  const [saved] = (await ana.day(lucia, "2027-03-10")).doses;
  expect(saved).toMatchObject({ status: "confirmed", confirmedBy: { userId: lucia.id, at: TOUCH } });

  const { events } = await ana.history(lucia);
  const about = events.filter(({ scheduledFor }) => scheduledFor === dose!.scheduledFor);
  expect(about.map(({ type }) => type)).toEqual(["dose_confirmation_late", "dose_confirmed"]);
  expect(about[1]!.at).toBe(TOUCH);
  expect(Date.parse(about[0]!.at)).toBeGreaterThan(Date.parse(TOUCH) + 3 * DAY - MINUTE);
  const page = await world.open(ana, { path: "/family/history" });
  await expect(page.getByText("A confirmação de Losartana (10h de 10/03) demorou a chegar do celular de Lúcia")).toBeVisible();
  await expect(page.getByText("Lúcia confirmou Losartana (10h)", { exact: true })).toBeVisible();
});

test("a hora do toque respeita cada limite", async ({ world }) => {
  const { ana, lucia } = await world.family();
  await lucia.medication({ times: ["09:00", "10:00", "11:30"] });
  const phone = await lucia.phone();
  const [nine, ten, later] = (await phone.alarms(lucia)).body.alarms;
  const now = () => new Date(world.now()).toISOString();
  expect((await phone.taken(lucia, ten!, iso(now(), 6 * MINUTE))).status).toBe(400);
  expect((await phone.taken(lucia, ten!, iso(ten!.scheduledFor, -HOUR - 1))).status).toBe(400);
  expect((await phone.taken(lucia, later!, now())).status).toBe(400);
  expect((await phone.taken(lucia, { ...ten!, scheduledFor: iso(ten!.scheduledFor, MINUTE) }, now())).status).toBe(404);
  expect((await ana.taken(lucia, ten!, TOUCH)).status).toBe(403);
  expect((await ana.day(lucia)).doses.every(({ confirmedBy }) => confirmedBy === null)).toBe(true);

  expect((await phone.taken(lucia, ten!, iso(now(), 4 * MINUTE))).status).toBe(200);
  const saved = (await ana.day(lucia)).doses[1]!;
  expect(Date.parse(saved.confirmedBy!.at)).toBeLessThanOrEqual(world.now());

  const touch = iso("2027-03-10T09:05:00-03:00");
  await world.travelTo("2027-03-17T09:05:30-03:00");
  expect((await phone.taken(lucia, nine!, touch)).status).toBe(400);
  await world.travelTo("2027-03-17T09:04:00-03:00");
  expect((await phone.taken(lucia, nine!, touch)).status).toBe(200);
});

test("o celular de uma pessoa não informa a hora de outra", async ({ world }) => {
  const { ana, lucia } = await world.family();
  const jorge = await ana.addPerson("Jorge");
  await lucia.medication();
  const [dose] = (await ana.day(lucia)).doses;
  expect((await (await jorge.phone()).taken(lucia, dose!, TOUCH)).status).toBe(404);
  expect((await ana.day(lucia)).doses[0]!.confirmedBy).toBeNull();
});

test("se a família já confirmou, o toque atrasado não muda nada", async ({ world }) => {
  const { ana, lucia } = await world.family();
  await lucia.medication();
  const phone = await lucia.phone();
  const [dose] = (await phone.alarms(lucia)).body.alarms;
  await ana.dose("confirm", lucia, dose!);
  const before = (await ana.day(lucia)).doses;
  await world.travel(2 * DAY);
  expect((await phone.taken(lucia, dose!, TOUCH)).status).toBe(200);
  expect((await ana.day(lucia, "2027-03-10")).doses).toEqual(before);
  const { events } = await ana.history(lucia);
  expect(events.filter(({ type }) => type.startsWith("dose_confirm"))).toHaveLength(1);
});

test("o toque atrasado e a família ao mesmo tempo deixam uma confirmação só", async ({ world }) => {
  const { ana, lucia } = await world.family();
  await lucia.medication();
  const phone = await lucia.phone();
  const [dose] = (await phone.alarms(lucia)).body.alarms;
  await world.travel(HOUR);
  const replies = await Promise.all([
    phone.taken(lucia, dose!, TOUCH),
    ana.dose("confirm", lucia, dose!),
    phone.taken(lucia, dose!, TOUCH),
    ana.dose("confirm", lucia, dose!),
  ]);
  expect(replies.map(({ status }) => status)).toEqual([200, 200, 200, 200]);
  expect(new Set(replies.map(({ body }) => JSON.stringify(body.doses[0]!.confirmedBy))).size).toBe(1);
  const { events } = await ana.history(lucia);
  expect(events.filter(({ type }) => type === "dose_confirmed")).toHaveLength(1);
});

test("o toque atrasado não traz de volta o que a família desfez, mas um toque novo vale", async ({ world }) => {
  const { ana, lucia } = await world.family();
  await lucia.medication();
  const phone = await lucia.phone();
  const [dose] = (await phone.alarms(lucia)).body.alarms;
  await phone.taken(lucia, dose!, TOUCH);
  await world.travel(10 * MINUTE);
  await ana.dose("undo", lucia, dose!);
  await world.travel(10 * MINUTE);

  expect((await phone.taken(lucia, dose!, TOUCH)).status).toBe(200);
  expect((await ana.day(lucia)).doses[0]!.confirmedBy).toBeNull();
  expect((await phone.alarms(lucia)).body.alarms[0]!.confirmed).toBe(false);

  const again = new Date(world.now()).toISOString();
  expect((await phone.taken(lucia, dose!, again)).status).toBe(200);
  expect((await ana.day(lucia)).doses[0]!.confirmedBy).toMatchObject({ userId: lucia.id, at: again });
});

for (const change of ["mudou o horário", "removeu o remédio"] as const) {
  test(`o toque sem internet vale mesmo se a família ${change} antes de ele chegar`, async ({ world }) => {
    const { ana, lucia } = await world.family();
    const { id } = await lucia.medication({ times: ["10:00", "11:00"] });
    const phone = await lucia.phone();
    const [ten, eleven] = (await phone.alarms(lucia)).body.alarms;
    await world.travel(15 * MINUTE);
    if (change === "removeu o remédio") await ana.ok("DELETE", `${lucia.path}/medications/${id}`);
    else {
      await ana.ok("PUT", `${lucia.path}/medications/${id}`, {
        name: "Losartana",
        instructions: "1 comprimido",
        times: ["15:00"],
        weekdays: [0, 1, 2, 3, 4, 5, 6],
      });
    }
    await world.travel(2 * HOUR);
    expect((await phone.taken(lucia, ten!, TOUCH)).status).toBe(200);
    expect((await phone.taken(lucia, eleven!, iso("2027-03-10T11:02:00-03:00"))).status).toBe(200);
    expect((await phone.dose("confirm", lucia, { ...eleven!, scheduledFor: iso("2027-03-10T12:00:00-03:00") })).status).toBe(404);
    const confirmed = (await ana.day(lucia)).doses.filter(({ status }) => status === "confirmed");
    expect(confirmed.map(({ time, confirmedBy }) => [time, confirmedBy!.at])).toEqual([
      ["10:00", TOUCH],
      ["11:00", iso("2027-03-10T11:02:00-03:00")],
    ]);
  });
}
