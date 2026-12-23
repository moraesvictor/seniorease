import type { ConfigService } from "@nestjs/config";
import { CareAttemptsService } from "../care/care-attempts.service";
import { CareCodesService } from "../care/care-codes.service";
import type { PrismaService } from "../prisma/prisma.service";
import { LoginLimitsService } from "./login-limits.service";

const EMAIL = "ana@example.com";
const HOME = "203.0.113.7";

function setUp() {
  const counts = new Map<string, number>();
  const origins = new Map<string, { seenAt: Date }>();
  const id = ({ userId, originHash }: { userId: string; originHash: string }) => `${userId}:${originHash}`;
  const prisma = {
    $queryRaw: jest.fn(async (_sql: TemplateStringsArray, key: string) => {
      counts.set(key, (counts.get(key) ?? 0) + 1);
      return [{ count: counts.get(key) }];
    }),
    careAttempt: {
      deleteMany: jest.fn(async ({ where }: { where: { key?: { in: string[] } } }) => {
        where.key?.in.forEach((key) => counts.delete(key));
      }),
      updateMany: jest.fn(async ({ where }: { where: { key: string } }) => {
        counts.set(where.key, (counts.get(where.key) ?? 1) - 1);
      }),
    },
    loginOrigin: {
      findUnique: jest.fn(async ({ where }) => origins.get(id(where.userId_originHash)) ?? null),
      upsert: jest.fn(async ({ create }) => origins.set(id(create), create)),
      deleteMany: jest.fn(),
    },
  } as unknown as PrismaService;
  const codes = new CareCodesService({ getOrThrow: () => "test" } as unknown as ConfigService);
  return new LoginLimitsService(prisma, new CareAttemptsService(prisma), codes);
}

async function allowed(attempt: () => Promise<void>, tries = 100) {
  for (let done = 0; done < tries; done += 1) {
    try {
      await attempt();
    } catch {
      return done;
    }
  }
  return tries;
}

describe("limites de entrada", () => {
  it("limita a mesma conta no mesmo lugar, com maiúsculas ou não", async () => {
    const limits = setUp();
    expect(await allowed(() => limits.beforeLogin(EMAIL, HOME, "ana"))).toBe(10);
    expect(await allowed(() => limits.beforeLogin(EMAIL.toUpperCase(), HOME, "ana"))).toBe(0);
    expect(await allowed(() => limits.beforeLogin(EMAIL, "198.51.100.1", "ana"), 1)).toBe(1);
  });

  it("limita um lugar que tenta muitas contas", async () => {
    const limits = setUp();
    let account = 0;
    expect(await allowed(() => limits.beforeLogin(`${(account += 1)}@example.com`, HOME, undefined))).toBe(60);
  });

  it("no limite da conta, quem já entrou de um lugar continua entrando dele", async () => {
    const limits = setUp();
    await limits.rememberOrigin("ana", HOME);
    let place = 0;
    expect(await allowed(() => limits.beforeLogin(EMAIL, `198.51.100.${(place += 1)}`, "ana"))).toBe(30);
    expect(await allowed(() => limits.beforeLogin(EMAIL, "192.0.2.1", "ana"), 1)).toBe(0);
    expect(await allowed(() => limits.beforeLogin(EMAIL, HOME, "ana"), 1)).toBe(1);
  });

  it("trata igual um email que não existe", async () => {
    const limits = setUp();
    await expect(allowed(() => limits.beforeLogin("ninguem@example.com", HOME, undefined))).resolves.toBe(10);
    await expect(limits.beforeLogin("ninguem@example.com", HOME, undefined)).rejects.toMatchObject({
      status: 429,
      message: "Muitas tentativas seguidas. Espere 15 minutos e tente de novo.",
    });
  });

  it("entrar certo zera a conta e não gasta o limite do lugar", async () => {
    const limits = setUp();
    for (let round = 0; round < 100; round += 1) {
      await limits.beforeLogin(EMAIL, HOME, "ana");
      await limits.afterLogin(EMAIL, HOME, "ana");
    }
    expect(await allowed(() => limits.beforeLogin(EMAIL, HOME, "ana"))).toBe(10);
  });

  it("limita contas novas e o Google por lugar", async () => {
    const limits = setUp();
    expect(await allowed(() => limits.beforeRegister(HOME))).toBe(20);
    expect(await allowed(() => limits.beforeGoogle(HOME))).toBe(30);
    expect(await allowed(() => limits.beforeRegister("198.51.100.1"), 5)).toBe(5);
  });
});
