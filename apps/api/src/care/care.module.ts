import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module";
import { TasksModule } from "../tasks/tasks.module";
import { CareAccessModule } from "./care-access.module";
import { CarePairingController } from "./care-pairing.controller";
import { CareController } from "./care.controller";
import { CareAttemptsService } from "./care-attempts.service";
import { CareCodesService } from "./care-codes.service";
import { CareDevicesService } from "./care-devices.service";
import { CareDosesService } from "./care-doses.service";
import { CareInvitesService } from "./care-invites.service";
import { CareMedicationsService } from "./care-medications.service";
import { CareNetworkService } from "./care-network.service";

@Module({
  imports: [AuthModule, CareAccessModule, TasksModule],
  controllers: [CareController, CarePairingController],
  providers: [
    CareAttemptsService,
    CareCodesService,
    CareDevicesService,
    CareDosesService,
    CareInvitesService,
    CareMedicationsService,
    CareNetworkService,
  ],
  exports: [CareAttemptsService, CareNetworkService],
})
export class CareModule {}
