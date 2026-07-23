import { ConflictException, UnauthorizedException } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import { Test } from "@nestjs/testing";
import * as bcrypt from "bcryptjs";
import { PrismaService } from "../prisma/prisma.service";
import { AuthService } from "./auth.service";

describe("AuthService", () => {
  let authService: AuthService;
  let prisma: { user: { findUnique: jest.Mock; create: jest.Mock } };

  beforeEach(async () => {
    prisma = {
      user: {
        findUnique: jest.fn(),
        create: jest.fn(),
      },
    };

    const moduleRef = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: PrismaService, useValue: prisma },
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

  describe("login", () => {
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
