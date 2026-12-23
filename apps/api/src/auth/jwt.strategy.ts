import { Injectable, UnauthorizedException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { PassportStrategy } from "@nestjs/passport";
import { ExtractJwt, Strategy } from "passport-jwt";
import { PrismaService } from "../prisma/prisma.service";
import type { RequestUser } from "./current-user.decorator";

export interface JwtPayload {
  sub: string;
  email?: string | null;
  access?: string;
  deviceId?: string;
}

const SEEN_INTERVAL_MS = 5 * 60_000;

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    configService: ConfigService,
    private readonly prisma: PrismaService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: configService.getOrThrow<string>("JWT_SECRET"),
    });
  }

  async validate(payload: JwtPayload): Promise<RequestUser> {
    if (payload.access === undefined && payload.deviceId === undefined) {
      const account = await this.prisma.user.findUnique({ where: { id: payload.sub }, select: { id: true } });
      if (!account) throw new UnauthorizedException("Esta conta não existe mais.");
      return { userId: payload.sub, email: payload.email ?? null, access: "account" };
    }
    const device =
      payload.access === "device" && payload.deviceId
        ? await this.prisma.careDevice.findFirst({
            where: { id: payload.deviceId, personId: payload.sub, revokedAt: null },
          })
        : null;
    if (!device) {
      throw new UnauthorizedException("Este celular não está mais ligado. Peça um novo código à rede de apoio.");
    }
    const now = new Date();
    if (!device.lastSeenAt || now.getTime() - device.lastSeenAt.getTime() > SEEN_INTERVAL_MS) {
      await this.prisma.careDevice.updateMany({ where: { id: device.id }, data: { lastSeenAt: now } });
    }
    return { userId: payload.sub, email: null, access: "device" };
  }
}
