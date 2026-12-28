import type { INestApplication } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import { Test } from "@nestjs/testing";
import type { AddressInfo } from "node:net";
import { PrismaService } from "../prisma/prisma.service";

const ID = "3f0c2d4e-6a51-4c7b-9a52-0d5b7f1e2a34";
const OTHER = "7b1d9c52-0f3e-4f6a-8d21-6c4e5a9b0f13";

const DEVICE_ROUTES = [
  "GET /care/me",
  "GET /care/people/:personId/alarms",
  "GET /care/people/:personId/day",
  "GET /profile",
  "GET /tasks",
  "PATCH /profile/settings",
  "PATCH /tasks/:taskId/steps/:stepId/complete",
  "POST /care/people/:personId/doses/confirm",
  "POST /care/people/:personId/doses/snooze",
  "POST /care/people/:personId/doses/undo",
];

const PUBLIC_ROUTES = [
  "POST /auth/google",
  "POST /auth/login",
  "POST /auth/register",
  "POST /care/devices/pair",
  "POST /care/devices/pair/preview",
];

interface Layer {
  route?: { path: string; methods: Record<string, boolean> };
}

describe("acesso do celular ligado", () => {
  let app: INestApplication;
  let baseUrl: string;
  let routes: string[];
  let jwt: JwtService;
  const findDevice = jest.fn();
  const findUser = jest.fn();
  const unavailable = jest.fn().mockRejectedValue(new Error("sem banco"));

  beforeAll(async () => {
    process.env.JWT_SECRET = "segredo-de-teste";
    const model = { findUnique: unavailable, findFirst: unavailable, findMany: unavailable, update: unavailable };
    const prisma = {
      careDevice: { findFirst: findDevice, updateMany: jest.fn() },
      user: { ...model, findUnique: findUser },
      task: model,
      careMembership: model,
      accessibilitySettings: model,
      $transaction: unavailable,
    };
    const { AppModule } = await import("../app.module");
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PrismaService)
      .useValue(prisma)
      .compile();
    app = moduleRef.createNestApplication({ logger: false });
    await app.listen(0, "127.0.0.1");
    baseUrl = `http://127.0.0.1:${(app.getHttpServer().address() as AddressInfo).port}`;
    jwt = moduleRef.get(JwtService, { strict: false });
    const stack: Layer[] = app.getHttpAdapter().getInstance()._router.stack;
    routes = stack.flatMap(({ route }) =>
      route ? Object.keys(route.methods).map((method) => `${method.toUpperCase()} ${route.path}`) : [],
    );
  });

  beforeEach(() => {
    findDevice.mockReset().mockResolvedValue({ id: ID, lastSeenAt: new Date() });
    findUser.mockReset().mockRejectedValue(new Error("sem banco"));
  });

  afterAll(() => app.close());

  async function statusOf(route: string, payload?: object, personId = ID, search = ""): Promise<number> {
    const [method, path] = route.split(" ") as [string, string];
    const response = await fetch(baseUrl + path.replace(":personId", personId).replace(/:\w+/g, ID) + search, {
      method,
      headers: payload ? { Authorization: `Bearer ${jwt.sign(payload)}` } : {},
    });
    return response.status;
  }

  const device = { sub: ID, deviceId: ID, access: "device" };

  it("recusa toda rota fora da lista permitida", async () => {
    const refused = routes.filter((route) => !DEVICE_ROUTES.includes(route) && !PUBLIC_ROUTES.includes(route));
    expect(refused.length).toBeGreaterThan(15);
    for (const route of refused) expect([route, await statusOf(route, device)]).toEqual([route, 403]);
  });

  it("deixa passar só as rotas permitidas", async () => {
    expect(routes).toEqual(expect.arrayContaining(DEVICE_ROUTES));
    for (const route of DEVICE_ROUTES) expect([401, 403]).not.toContain(await statusOf(route, device));
  });

  it("vale só para a própria pessoa em toda rota permitida", async () => {
    const ofPerson = DEVICE_ROUTES.filter((route) => route.includes(":personId"));
    expect(ofPerson.length).toBeGreaterThan(3);
    for (const route of ofPerson) expect([route, await statusOf(route, device, OTHER)]).toEqual([route, 404]);
    for (const route of DEVICE_ROUTES) {
      expect([route, await statusOf(route, device, ID, `?personId=${OTHER}`)]).toEqual([route, 404]);
    }
  });

  it("só usa identificadores conhecidos nas rotas permitidas", () => {
    const names = DEVICE_ROUTES.flatMap((route) => route.match(/:\w+/g) ?? []);
    expect([...new Set(names)].sort()).toEqual([":personId", ":stepId", ":taskId"]);
  });

  it("exige acesso em toda rota que não é pública", async () => {
    for (const route of routes) {
      const status = await statusOf(route);
      expect([route, status === 401]).toEqual([route, !PUBLIC_ROUTES.includes(route)]);
    }
  });

  it("bloqueia celular removido", async () => {
    findDevice.mockResolvedValue(null);
    for (const route of DEVICE_ROUTES) expect([route, await statusOf(route, device)]).toEqual([route, 401]);
    expect(findDevice).toHaveBeenCalledWith({ where: { id: ID, personId: ID, revokedAt: null } });
  });

  it("recusa o acesso de uma conta excluída", async () => {
    findUser.mockResolvedValue(null);
    for (const route of routes.filter((candidate) => !PUBLIC_ROUTES.includes(candidate))) {
      expect([route, await statusOf(route, { sub: ID, email: "ana@example.com" })]).toEqual([route, 401]);
    }
  });

  it("não trata um acesso incompleto como conta", async () => {
    expect(await statusOf("GET /care/me", { sub: ID, access: "device" })).toBe(401);
    expect(await statusOf("GET /care/me", { sub: ID, deviceId: ID })).toBe(401);
    expect(await statusOf("GET /care/me", { sub: ID, access: "outro" })).toBe(401);
  });
});
