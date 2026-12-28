import { button, link } from "./support/screens";
import { expect, test } from "./support/test";
import { MINUTE, Person, Session, settled, type World } from "./support/world";

type Call = [method: string, path: string, body?: unknown];

const MEDICATION = { name: "Outro", instructions: "1", times: ["10:00"], weekdays: [1] };
const ACTIVITY = { title: "Outra", stepInstructions: ["Passo"] };
const UNKNOWN = "11111111-1111-4111-8111-111111111111";

interface Ids {
  medicationId: string;
  taskId: string;
  memberId: string;
  deviceId: string;
}

const changes = ({ path, id }: Person, ids: Ids): Call[] => [
  ["POST", `${path}/medications`, MEDICATION],
  ["PUT", `${path}/medications/${ids.medicationId}`, MEDICATION],
  ["DELETE", `${path}/medications/${ids.medicationId}`],
  ["POST", `${path}/tasks`, ACTIVITY],
  ["DELETE", `${path}/tasks/${ids.taskId}`],
  ["PATCH", `${path}/network`, { memberIds: [ids.memberId] }],
  ["PATCH", `${path}/members/${ids.memberId}`, { role: "supporter" }],
  ["DELETE", `${path}/members/${ids.memberId}`],
  ["PATCH", `${path}/time-zone`, { timeZone: "America/Manaus" }],
  ["POST", `${path}/devices/pairing`],
  ["GET", `${path}/devices`],
  ["DELETE", `${path}/devices/${ids.deviceId}`],
  ["POST", "/care/invites", { personId: id, role: "supporter", relationship: "Neta" }],
];

const reads = ({ path }: Person): Call[] => [
  ["GET", `${path}/network`],
  ["GET", `${path}/medications`],
  ["GET", `${path}/day`],
  ["GET", `${path}/tasks`],
];

async function expectAll(session: Session, calls: Call[], status: number) {
  const results = await Promise.all(
    calls.map(async ([method, path, body]) => [method, path, (await session.send(method, path, body)).status]),
  );
  expect(results).toEqual(calls.map(([method, path]) => [method, path, status]));
}

async function prepare({ ana, lucia }: { ana: Session; lucia: Person }) {
  const { id: medicationId } = await lucia.medication({ times: ["08:00", "10:00"] });
  const { id: taskId, steps } = await lucia.activity("Caminhar", ["Calçar o tênis"]);
  const device = await lucia.phone();
  const [{ id: deviceId }] = await ana.ok<[{ id: string }]>("GET", `${lucia.path}/devices`);
  const memberId = (await ana.network(lucia))[0]!.id;
  const [dose] = (await ana.day(lucia)).doses;
  const snapshot = async () => ({
    medications: await ana.ok("GET", `${lucia.path}/medications`),
    tasks: await ana.ok("GET", `${lucia.path}/tasks`),
    network: await ana.network(lucia),
    events: (await ana.history(lucia)).events,
  });
  return { ids: { medicationId, taskId, memberId, deviceId }, stepId: steps[0]!.id, device, dose: dose!, snapshot };
}

test("o celular da pessoa só lê e confirma, mesmo chamando o servidor direto", async ({ world }) => {
  const { ana, lucia } = await world.family();
  const { ids, stepId, device, dose, snapshot } = await prepare({ ana, lucia });
  expect((await device.dose("confirm", lucia, dose)).status).toBe(200);
  const before = await snapshot();
  await expectAll(
    device,
    [
      ...changes(lucia, ids),
      ["GET", `${lucia.path}/network`],
      ["GET", `${lucia.path}/medications`],
      ["GET", `${lucia.path}/tasks`],
      ["GET", `${lucia.path}/history`],
      ["POST", `${lucia.path}/doses/claim`, { medicationId: dose.medicationId, scheduledFor: dose.scheduledFor }],
      ["POST", `${lucia.path}/doses/undo`, { medicationId: dose.medicationId, scheduledFor: dose.scheduledFor }],
      ["POST", "/care/people", { name: "Outra", relationship: "Mãe", consentConfirmed: true }],
      ["POST", "/care/invites/preview", { code: "ABCDEFGH" }],
      ["POST", "/care/invites/accept", { code: "ABCDEFGH" }],
      ["POST", "/tasks", ACTIVITY],
      ["DELETE", `/tasks/${ids.taskId}`],
      ["PATCH", "/profile/reminders", { enabled: false, dailySummary: false, beforeEachStep: false }],
    ],
    403,
  );
  expect(await snapshot()).toEqual(before);

  await expectAll(
    device,
    [
      ["GET", "/care/me"],
      ["GET", `${lucia.path}/day`],
      ["GET", "/tasks"],
      ["GET", "/profile"],
      ["PATCH", `/tasks/${ids.taskId}/steps/${stepId}/complete`],
    ],
    200,
  );
});

async function helperWithPhone(world: World) {
  const { ana, lucia } = await world.family();
  const jorge = await (await world.account("Jorge")).join(ana, lucia, "responsible");
  const { personId } = await jorge.ok<{ personId: string }>("GET", "/care/me");
  await world.sql(
    `INSERT INTO care_memberships (id, "personId", "userId", role, relationship, position)
     SELECT gen_random_uuid(), $1, "userId", 'responsible', 'Irmã', 0 FROM care_memberships WHERE "personId" = $2 AND "userId" <> $1`,
    [personId, lucia.id],
  );
  const own = new Person(world, ana, personId, "Jorge");
  return { ana, lucia, jorge, own, phone: await own.phone() };
}

test("o celular conectado vale só para a própria pessoa", async ({ world }) => {
  const { ana, lucia, jorge, own, phone } = await helperWithPhone(world);
  const { ids, stepId, dose, snapshot } = await prepare({ ana, lucia });
  await own.medication();
  const activity = await own.activity("Regar as plantas", ["Encher o regador"]);
  const key = { medicationId: dose.medicationId, scheduledFor: dose.scheduledFor };
  const before = await snapshot();
  const calls = ({ path }: Person): Call[] => [
    ["GET", `${path}/day`],
    ["GET", `${path}/alarms`],
    ["POST", `${path}/doses/confirm`, key],
    ["POST", `${path}/doses/snooze`, key],
  ];
  await expectAll(
    phone,
    [
      ...calls(lucia),
      ["GET", `${lucia.path.toUpperCase().replace("/CARE/PEOPLE", "/care/people")}/day`],
      ["PATCH", `/tasks/${ids.taskId}/steps/${stepId}/complete`],
    ],
    404,
  );
  expect(await snapshot()).toEqual(before);
  expect((await ana.day(lucia)).doses[0]).toEqual(dose);

  expect(await phone.ok("GET", "/care/me")).toMatchObject({ personId: own.id, access: "device", caringFor: [] });
  expect(await phone.ok("GET", "/profile")).toMatchObject({ id: own.id });
  expect(await phone.ok<{ id: string }[]>("GET", "/tasks")).toMatchObject([{ id: activity.id }]);
  const [mine] = (await phone.alarms(own)).body.alarms;
  expect((await phone.dose("snooze", own, mine!)).status).toBe(200);
  expect((await phone.dose("confirm", own, mine!)).status).toBe(200);
  await expectAll(phone, [["PATCH", `/tasks/${activity.id}/steps/${activity.steps[0]!.id}/complete`]], 200);

  expect(await jorge.ok("GET", "/care/me")).toMatchObject({ caringFor: [{ personId: lucia.id }] });
  await expectAll(jorge, reads(lucia), 200);
  expect((await jorge.dose("confirm", lucia, dose)).status).toBe(200);
});

test("quem é apoio lê, confirma e avisa, mas não muda os cadastros", async ({ world }) => {
  const { ana, lucia } = await world.family();
  const bia = await (await world.account("Bia")).join(ana, lucia);
  const { ids, device, dose, snapshot } = await prepare({ ana, lucia });
  const before = await snapshot();
  await expectAll(bia, changes(lucia, ids), 403);
  expect((await bia.dose("snooze", lucia, dose)).status).toBe(403);
  expect(await snapshot()).toEqual(before);

  await expectAll(bia, [...reads(lucia), ["GET", `${lucia.path}/history`]], 200);
  await ana.dose("confirm", lucia, dose);
  expect((await bia.dose("undo", lucia, dose)).status).toBe(403);
  await ana.dose("undo", lucia, dose);
  await device.dose("confirm", lucia, dose);
  expect(await bia.dose("undo", lucia, dose)).toMatchObject({
    status: 403,
    body: { message: "Só quem é responsável pode desfazer." },
  });
  expect((await ana.dose("undo", lucia, dose)).status).toBe(200);
  expect((await bia.dose("claim", lucia, dose)).status).toBe(200);
  expect((await bia.dose("confirm", lucia, dose)).status).toBe(200);
  expect((await bia.dose("undo", lucia, dose)).status).toBe(200);
});

test("outra família não lê nem muda nada, nem descobre se a pessoa existe", async ({ world }) => {
  const { ana, lucia } = await world.family();
  const { ids, dose, snapshot } = await prepare({ ana, lucia });
  const { ana: davi, lucia: joao } = await world.family("João", "Davi");
  const joaoPhone = await joao.phone();
  const before = await snapshot();
  const key = { medicationId: dose.medicationId, scheduledFor: dose.scheduledFor };
  const everything: Call[] = [
    ...reads(lucia),
    ...changes(lucia, ids),
    ["GET", `${lucia.path}/history`],
    ...(["confirm", "undo", "snooze", "claim"].map((action) => ["POST", `${lucia.path}/doses/${action}`, key]) as Call[]),
  ];
  await expectAll(davi, everything, 404);
  await expectAll(joaoPhone, [["GET", `${lucia.path}/day`], ["POST", `${lucia.path}/doses/confirm`, key]], 404);
  const missing = await davi.send("GET", `/care/people/${UNKNOWN}/day`);
  expect(await davi.send("GET", `${lucia.path}/day`)).toEqual(missing);

  await expectAll(
    davi,
    [
      ["PUT", `${joao.path}/medications/${ids.medicationId}`, MEDICATION],
      ["DELETE", `${joao.path}/medications/${ids.medicationId}`],
      ["DELETE", `${joao.path}/tasks/${ids.taskId}`],
      ["PATCH", `${joao.path}/members/${ids.memberId}`, { role: "supporter" }],
      ["DELETE", `${joao.path}/members/${ids.memberId}`],
      ["DELETE", `${joao.path}/devices/${ids.deviceId}`],
      ["POST", `${joao.path}/doses/confirm`, key],
      ["DELETE", `/tasks/${ids.taskId}`],
    ],
    404,
  );
  expect(await snapshot()).toEqual(before);
});

test("sem entrar, o servidor não mostra nada", async ({ world }) => {
  const { ana, lucia } = await world.family();
  const { ids } = await prepare({ ana, lucia });
  const visitor = new Session(world, null, "account");
  await expectAll(
    visitor,
    [...reads(lucia), ...changes(lucia, ids), ["GET", "/care/me"], ["GET", "/profile"], ["GET", "/tasks"]],
    401,
  );
});

test("celular removido não lê nem confirma mais", async ({ world }) => {
  const { ana, lucia } = await world.family();
  const { ids, device, dose } = await prepare({ ana, lucia });
  await ana.ok("DELETE", `${lucia.path}/devices/${ids.deviceId}`);
  const key = { medicationId: dose.medicationId, scheduledFor: dose.scheduledFor };
  await expectAll(
    device,
    [["GET", "/care/me"], ["GET", `${lucia.path}/day`], ["POST", `${lucia.path}/doses/confirm`, key], ["GET", "/tasks"], ["GET", "/profile"]],
    401,
  );
});

test("a tela de quem é apoio não oferece o que ela não pode fazer", async ({ world }) => {
  const { ana, lucia } = await world.family();
  const bia = await (await world.account("Bia")).join(ana, lucia);
  const { device, dose } = await prepare({ ana, lucia });
  await device.dose("confirm", lucia, dose);
  const page = await world.open(bia);
  await settled(page);
  await expect(page.getByText("Só quem é responsável pode desfazer a confirmação de outra pessoa.")).toBeVisible();
  await expect(button(page, /^Desfazer/)).toHaveCount(0);
  await expect(link(page, /^Celular de/)).toHaveCount(0);
  await link(page, "Cadastro e opções").click();
  await expect(page).toHaveURL("/family/person");
  await expect(page.getByText("Só quem é responsável pode conectar ou desconectar o celular: Ana.")).toBeVisible();
  await expect(page.getByText("Só quem é responsável pode excluir Lúcia: Ana.")).toBeVisible();
  await expect(button(page, "Sair da rede")).toBeVisible();
  await expect(link(page, /Excluir|conectar/i)).toHaveCount(0);
  for (const [path, hidden] of [
    ["/family/medications", /^(Adicionar remédio|Mudar|Remover)/],
    ["/family/activities", /^(Criar atividade|Excluir)/],
    ["/family/network", /^(Criar código|Mudar|Remover|Subir|Descer)/],
    ["/family/time-zone", /^Mudar horário/],
    ["/family/device", /^(Criar código|Desconectar)/],
  ] as const) {
    await page.goto(path);
    await settled(page);
    await expect(page.getByText(/Só quem é responsável pode/).first()).toBeVisible();
    await expect(button(page, hidden)).toHaveCount(0);
  }
});

test("apoio que vira responsável passa a poder mudar", async ({ world }) => {
  const { ana, lucia } = await world.family();
  const bia = await (await world.account("Bia")).join(ana, lucia);
  const page = await world.open(bia, { path: "/family/medications" });
  await expect(page.getByText(/Só quem é responsável pode/)).toBeVisible();
  const member = (await ana.network(lucia)).find(({ name }) => name === "Bia")!;
  await ana.ok("PATCH", `${lucia.path}/members/${member.id}`, { role: "responsible" });
  await page.reload();
  await expect(button(page, "Adicionar remédio")).toBeVisible();
});

test("a pessoa não vê opções de cadastro nem o que é da família", async ({ world }) => {
  const { lucia } = await world.family();
  await lucia.medication();
  const page = await world.open(await lucia.phone());
  await expect(button(page, "Já tomei")).toBeVisible();
  await world.travel(MINUTE);
  await expect(link(page, /Família|Perfil|Remédios|Rede de apoio|Histórico/)).toHaveCount(0);
  await expect(button(page, /Adicionar|Mudar|Remover|Excluir|Criar|Sair/)).toHaveCount(0);
});
