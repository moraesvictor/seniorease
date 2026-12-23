import { ConflictException, HttpException, UnauthorizedException } from "@nestjs/common";
import type { JwtService } from "@nestjs/jwt";
import * as bcrypt from "bcryptjs";
import type { PrismaService } from "../prisma/prisma.service";
import { AccountsService } from "./accounts.service";
import { AuthService } from "./auth.service";
import type { GoogleIdentityService } from "./google-identity.service";
import type { LoginLimitsService } from "./login-limits.service";

const HOME = "203.0.113.7";
const PASSWORD = "senha-correta";
const passwordHash = bcrypt.hashSync(PASSWORD, 4);
const maria = { id: "user-1", email: "maria@example.com", passwordHash };

function setUp(sameEmail: object[] = []) {
  const prisma = {
    $queryRaw: jest.fn().mockResolvedValue(sameEmail),
    user: { findUnique: jest.fn().mockResolvedValue(null), create: jest.fn().mockResolvedValue(maria) },
  };
  const google = { identify: jest.fn().mockResolvedValue({ sub: "google-1", email: "Maria@Example.com", name: "Maria" }) };
  const limits = {
    beforeLogin: jest.fn(),
    afterLogin: jest.fn(),
    beforeRegister: jest.fn(),
    beforeGoogle: jest.fn(),
    rememberOrigin: jest.fn(),
  };
  const service = new AuthService(
    prisma as unknown as PrismaService,
    { sign: () => "signed-token" } as unknown as JwtService,
    google as unknown as GoogleIdentityService,
    new AccountsService(prisma as unknown as PrismaService),
    limits as unknown as LoginLimitsService,
  );
  return { service, prisma, google, limits };
}

describe("AuthService", () => {
  describe("register", () => {
    const input = { name: "Maria", email: "Maria@Example.com", password: PASSWORD };

    it("rejeita cadastro com email já existente", async () => {
      const { service, prisma } = setUp([maria]);
      await expect(service.register(input, HOME)).rejects.toBeInstanceOf(ConflictException);
      expect(prisma.user.create).not.toHaveBeenCalled();
    });

    it("cria a conta com o email em minúsculas e preferências padrão", async () => {
      const { service, prisma } = setUp();
      await expect(service.register(input, HOME)).resolves.toEqual({ accessToken: "signed-token" });
      expect(prisma.user.create.mock.calls[0][0].data).toMatchObject({
        email: "maria@example.com",
        accessibilitySettings: { create: expect.any(Object) },
      });
    });

    it("para no limite antes de criar", async () => {
      const { service, prisma, limits } = setUp();
      limits.beforeRegister.mockRejectedValue(new HttpException("Espere", 429));
      await expect(service.register(input, HOME)).rejects.toMatchObject({ status: 429 });
      expect(prisma.user.create).not.toHaveBeenCalled();
    });
  });

  describe("loginWithGoogle", () => {
    it("entra na conta já ligada ao Google", async () => {
      const { service, prisma } = setUp();
      prisma.user.findUnique.mockResolvedValue(maria);
      await expect(service.loginWithGoogle("code", HOME)).resolves.toEqual({ accessToken: "signed-token" });
      expect(prisma.user.findUnique).toHaveBeenCalledWith({ where: { googleSub: "google-1" } });
      expect(prisma.user.create).not.toHaveBeenCalled();
    });

    it("cria a conta sem senha e com o email em minúsculas", async () => {
      const { service, prisma } = setUp();
      await expect(service.loginWithGoogle("code", HOME)).resolves.toEqual({ accessToken: "signed-token" });
      const { data } = prisma.user.create.mock.calls[0][0];
      expect(data).toMatchObject({ googleSub: "google-1", email: "maria@example.com", name: "Maria" });
      expect(data).not.toHaveProperty("passwordHash");
    });

    it("não liga sozinho a uma conta que já usa senha", async () => {
      const { service, prisma } = setUp([maria]);
      await expect(service.loginWithGoogle("code", HOME)).rejects.toBeInstanceOf(ConflictException);
      expect(prisma.user.create).not.toHaveBeenCalled();
    });

    it("não cria conta quando o Google não confirma a pessoa", async () => {
      const { service, prisma, google } = setUp();
      google.identify.mockRejectedValue(new UnauthorizedException());
      await expect(service.loginWithGoogle("code", HOME)).rejects.toBeInstanceOf(UnauthorizedException);
      expect(prisma.user.create).not.toHaveBeenCalled();
    });
  });

  describe("login", () => {
    const login = (service: AuthService, email = maria.email, password = PASSWORD) =>
      service.login({ email, password }, HOME);

    it.each([
      ["a conta usa o Google", [{ ...maria, passwordHash: null }], PASSWORD],
      ["o email não existe", [], PASSWORD],
      ["a senha está errada", [maria], "outra-senha"],
    ])("responde do mesmo jeito quando %s", async (_case, accounts, password) => {
      const { service, limits } = setUp(accounts);
      await expect(login(service, maria.email, password)).rejects.toMatchObject({
        status: 401,
        message: "Email ou senha incorretos.",
      });
      expect(limits.beforeLogin).toHaveBeenCalled();
      expect(limits.afterLogin).not.toHaveBeenCalled();
    });

    it("entra com o email em maiúsculas", async () => {
      const { service, limits } = setUp([maria]);
      await expect(login(service, "MARIA@EXAMPLE.COM")).resolves.toEqual({ accessToken: "signed-token" });
      expect(limits.afterLogin).toHaveBeenCalledWith("MARIA@EXAMPLE.COM", HOME, "user-1");
    });

    it("com duas contas antigas parecidas, só vale a escrita exata", async () => {
      const other = { ...maria, id: "user-2", email: "Maria@example.com" };
      const { service, limits } = setUp([maria, other]);
      await login(service, "Maria@example.com");
      expect(limits.afterLogin).toHaveBeenLastCalledWith("Maria@example.com", HOME, "user-2");
      await login(service, "maria@example.com");
      expect(limits.afterLogin).toHaveBeenLastCalledWith("maria@example.com", HOME, "user-1");
      await expect(login(service, "MARIA@example.com")).rejects.toBeInstanceOf(UnauthorizedException);
    });
  });
});
