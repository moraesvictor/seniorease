import { ConflictException, UnauthorizedException } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import { Test } from "@nestjs/testing";
import * as bcrypt from "bcryptjs";
import { PrismaService } from "../prisma/prisma.service";
import { AuthService } from "./auth.service";
import { GoogleIdentityService } from "./google-identity.service";

describe("AuthService", () => {
  let authService: AuthService;
  let prisma: { user: { findUnique: jest.Mock; findFirst: jest.Mock; create: jest.Mock } };
  let google: { identify: jest.Mock };

  beforeEach(async () => {
    google = {
      identify: jest.fn().mockResolvedValue({ sub: "google-1", email: "maria@example.com", name: "Maria" }),
    };
    prisma = {
      user: {
        findUnique: jest.fn(),
        findFirst: jest.fn(),
        create: jest.fn(),
      },
    };

    const moduleRef = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: PrismaService, useValue: prisma },
        { provide: GoogleIdentityService, useValue: google },
        { provide: JwtService, useValue: { sign: () => "signed-token" } },
      ],
    }).compile();

    authService = moduleRef.get(AuthService);
  });

  describe("register", () => {
    it("rejeita cadastro com email já existente", async () => {
      prisma.user.findUnique.mockResolvedValue({ id: "user-1" });

      await expect(
        authService.register({ name: "Maria", email: "maria@example.com", password: "senha-forte" }),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it("cria o usuário com preferências padrão de acessibilidade e devolve um token", async () => {
      prisma.user.findUnique.mockResolvedValue(null);
      prisma.user.create.mockResolvedValue({ id: "user-1", email: "maria@example.com" });

      const result = await authService.register({
        name: "Maria",
        email: "maria@example.com",
        password: "senha-forte",
      });

      expect(result).toEqual({ accessToken: "signed-token" });
      expect(prisma.user.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            accessibilitySettings: expect.objectContaining({ create: expect.any(Object) }),
          }),
        }),
      );
    });
  });

  describe("loginWithGoogle", () => {
    it("entra na conta já ligada ao Google", async () => {
      prisma.user.findUnique.mockResolvedValue({ id: "user-1", email: "maria@example.com" });

      await expect(authService.loginWithGoogle("code")).resolves.toEqual({ accessToken: "signed-token" });
      expect(prisma.user.findUnique).toHaveBeenCalledWith({ where: { googleSub: "google-1" } });
      expect(prisma.user.create).not.toHaveBeenCalled();
    });

    it("cria a conta sem senha no primeiro acesso", async () => {
      prisma.user.findUnique.mockResolvedValue(null);
      prisma.user.findFirst.mockResolvedValue(null);
      prisma.user.create.mockResolvedValue({ id: "user-1", email: "maria@example.com" });

      await expect(authService.loginWithGoogle("code")).resolves.toEqual({ accessToken: "signed-token" });
      const { data } = prisma.user.create.mock.calls[0][0];
      expect(data).toMatchObject({ googleSub: "google-1", email: "maria@example.com", name: "Maria" });
      expect(data).not.toHaveProperty("passwordHash");
    });

    it("não liga sozinho a uma conta que já usa senha", async () => {
      prisma.user.findUnique.mockResolvedValue(null);
      prisma.user.findFirst.mockResolvedValue({ id: "user-1", email: "maria@example.com" });

      await expect(authService.loginWithGoogle("code")).rejects.toBeInstanceOf(ConflictException);
      expect(prisma.user.create).not.toHaveBeenCalled();
    });

    it("não cria conta quando o Google não confirma a pessoa", async () => {
      google.identify.mockRejectedValue(new UnauthorizedException());

      await expect(authService.loginWithGoogle("code")).rejects.toBeInstanceOf(UnauthorizedException);
      expect(prisma.user.create).not.toHaveBeenCalled();
    });
  });

  describe("login", () => {
    it("rejeita senha em conta criada pelo Google", async () => {
      prisma.user.findUnique.mockResolvedValue({ id: "user-1", email: "maria@example.com", passwordHash: null });

      await expect(authService.login({ email: "maria@example.com", password: "x" })).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
    });

    it("rejeita quando o usuário não existe", async () => {
      prisma.user.findUnique.mockResolvedValue(null);

      await expect(authService.login({ email: "ninguem@example.com", password: "x" })).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
    });

    it("rejeita quando a senha está incorreta", async () => {
      const passwordHash = await bcrypt.hash("senha-correta", 10);
      prisma.user.findUnique.mockResolvedValue({ id: "user-1", email: "maria@example.com", passwordHash });

      await expect(
        authService.login({ email: "maria@example.com", password: "senha-errada" }),
      ).rejects.toBeInstanceOf(UnauthorizedException);
    });

    it("devolve um token quando a senha está correta", async () => {
      const passwordHash = await bcrypt.hash("senha-correta", 10);
      prisma.user.findUnique.mockResolvedValue({ id: "user-1", email: "maria@example.com", passwordHash });

      const result = await authService.login({ email: "maria@example.com", password: "senha-correta" });

      expect(result).toEqual({ accessToken: "signed-token" });
    });
  });
});
