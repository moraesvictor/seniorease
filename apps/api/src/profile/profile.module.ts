import { Module } from "@nestjs/common";
import { CareModule } from "../care/care.module";
import { PrismaModule } from "../prisma/prisma.module";
import { AccountDeletionService } from "./account-deletion.service";
import { ProfileController } from "./profile.controller";
import { PrismaProfileRepository } from "./prisma-profile.repository";

@Module({
  imports: [CareModule, PrismaModule],
  controllers: [ProfileController],
  providers: [AccountDeletionService, PrismaProfileRepository],
})
export class ProfileModule {}
