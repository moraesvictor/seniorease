import { Module } from "@nestjs/common";
import { PrismaModule } from "../prisma/prisma.module";
import { ProfileController } from "./profile.controller";
import { PrismaProfileRepository } from "./prisma-profile.repository";

@Module({
  imports: [PrismaModule],
  controllers: [ProfileController],
  providers: [PrismaProfileRepository],
})
export class ProfileModule {}
