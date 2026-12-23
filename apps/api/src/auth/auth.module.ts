import { Module } from "@nestjs/common";
import { ConfigModule, ConfigService } from "@nestjs/config";
import { JwtModule } from "@nestjs/jwt";
import { PassportModule } from "@nestjs/passport";
import { CareAttemptsModule } from "../care/care-attempts.module";
import { PrismaModule } from "../prisma/prisma.module";
import { AuthController } from "./auth.controller";
import { AccountsService } from "./accounts.service";
import { AuthService } from "./auth.service";
import { GoogleIdentityService } from "./google-identity.service";
import { JwtStrategy } from "./jwt.strategy";
import { LoginLimitsService } from "./login-limits.service";

@Module({
  imports: [
    CareAttemptsModule,
    PrismaModule,
    PassportModule,
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.getOrThrow<string>("JWT_SECRET"),
        signOptions: { expiresIn: config.get<string>("JWT_EXPIRES_IN") ?? "7d" },
      }),
    }),
  ],
  controllers: [AuthController],
  exports: [JwtModule],
  providers: [AccountsService, AuthService, GoogleIdentityService, JwtStrategy, LoginLimitsService],
})
export class AuthModule {}
