import { Injectable, UnauthorizedException } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import * as bcrypt from "bcryptjs";
import { randomUUID } from "node:crypto";
import { PrismaService } from "../prisma/prisma.service";
import { AccountsService } from "./accounts.service";
import type { LoginDto } from "./dto/login.dto";
import type { RegisterDto } from "./dto/register.dto";
import { GoogleIdentityService } from "./google-identity.service";
import { LoginLimitsService } from "./login-limits.service";

const HASH_ROUNDS = 10;

@Injectable()
export class AuthService {
  private readonly unusableHash = bcrypt.hash(randomUUID(), HASH_ROUNDS);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly googleIdentity: GoogleIdentityService,
    private readonly accounts: AccountsService,
    private readonly limits: LoginLimitsService,
  ) {}

  async register({ name, email, password }: RegisterDto, address: string) {
    await this.limits.beforeRegister(address);
    const passwordHash = await bcrypt.hash(password, HASH_ROUNDS);
    const user = await this.accounts.create({ name, email, passwordHash }, "Já existe uma conta com este email.");
    await this.limits.rememberOrigin(user.id, address);
    return this.signToken(user.id, user.email);
  }

  async login({ email, password }: LoginDto, address: string) {
    const user = await this.accounts.findByEmail(email);
    await this.limits.beforeLogin(email, address, user?.id);

    const matches = await bcrypt.compare(password, user?.passwordHash ?? (await this.unusableHash));
    if (!user?.passwordHash || !matches) {
      throw new UnauthorizedException("Email ou senha incorretos.");
    }

    await this.limits.afterLogin(email, address, user.id);
    return this.signToken(user.id, user.email);
  }

  async loginWithGoogle(code: string, address: string) {
    await this.limits.beforeGoogle(address);
    const { sub, email, name } = await this.googleIdentity.identify(code);
    const linked = await this.prisma.user.findUnique({ where: { googleSub: sub } });
    if (linked) {
      return this.signToken(linked.id, linked.email);
    }

    const user = await this.accounts.create(
      { name, email, googleSub: sub },
      "Você já tem uma conta com este email. Entre com sua senha.",
    );
    return this.signToken(user.id, user.email);
  }

  private signToken(userId: string, email: string | null) {
    const accessToken = this.jwtService.sign({ sub: userId, email });
    return { accessToken };
  }
}
