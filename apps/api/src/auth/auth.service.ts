import { ConflictException, Injectable, UnauthorizedException } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import { DEFAULT_ACCESSIBILITY_SETTINGS, DEFAULT_REMINDER_PREFERENCES } from "@seniorease/domain";
import * as bcrypt from "bcryptjs";
import { PrismaService } from "../prisma/prisma.service";
import type { LoginDto } from "./dto/login.dto";
import type { RegisterDto } from "./dto/register.dto";
import { GoogleIdentityService } from "./google-identity.service";

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly googleIdentity: GoogleIdentityService,
  ) {}

  async register(dto: RegisterDto) {
    const existing = await this.prisma.user.findUnique({ where: { email: dto.email } });
    if (existing) {
      throw new ConflictException("Já existe uma conta com este email.");
    }

    const passwordHash = await bcrypt.hash(dto.password, 10);

    const user = await this.prisma.user.create({
      data: {
        name: dto.name,
        email: dto.email,
        passwordHash,
        accessibilitySettings: { create: DEFAULT_ACCESSIBILITY_SETTINGS },
        reminderPreferences: { create: DEFAULT_REMINDER_PREFERENCES },
      },
    });

    return this.signToken(user.id, user.email);
  }

  async login(dto: LoginDto) {
    const user = await this.prisma.user.findUnique({ where: { email: dto.email } });
    if (!user?.passwordHash) {
      throw new UnauthorizedException("Email ou senha incorretos.");
    }

    const passwordMatches = await bcrypt.compare(dto.password, user.passwordHash);
    if (!passwordMatches) {
      throw new UnauthorizedException("Email ou senha incorretos.");
    }

    return this.signToken(user.id, user.email);
  }

  async loginWithGoogle(code: string) {
    const identity = await this.googleIdentity.identify(code);
    const linked = await this.prisma.user.findUnique({ where: { googleSub: identity.sub } });
    if (linked) {
      return this.signToken(linked.id, linked.email);
    }

    const sameEmail = await this.prisma.user.findFirst({
      where: { email: { equals: identity.email, mode: "insensitive" } },
    });
    if (sameEmail) {
      throw new ConflictException("Você já tem uma conta com este email. Entre com sua senha.");
    }

    const user = await this.prisma.user.create({
      data: {
        name: identity.name,
        email: identity.email,
        googleSub: identity.sub,
        accessibilitySettings: { create: DEFAULT_ACCESSIBILITY_SETTINGS },
        reminderPreferences: { create: DEFAULT_REMINDER_PREFERENCES },
      },
    });

    return this.signToken(user.id, user.email);
  }

  private signToken(userId: string, email: string | null) {
    const accessToken = this.jwtService.sign({ sub: userId, email });
    return { accessToken };
  }
}
