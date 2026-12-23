import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module";
import { TasksModule } from "../tasks/tasks.module";
import { CareAccessModule } from "./care-access.module";
import { CarePairingController } from "./care-pairing.controller";
import { CareController } from "./care.controller";
import { CareAttemptsModule } from "./care-attempts.module";
import { CareDevicesService } from "./care-devices.service";
import { CareDosesService } from "./care-doses.service";
import { CareInvitesService } from "./care-invites.service";
import { CareMedicationsService } from "./care-medications.service";
import { CareNetworkService } from "./care-network.service";

@Module({
  imports: [AuthModule, CareAccessModule, CareAttemptsModule, TasksModule],
  controllers: [CareController, CarePairingController],
  providers: [
    CareDevicesService,
    CareDosesService,
    CareInvitesService,
    CareMedicationsService,
    CareNetworkService,
  ],
  exports: [CareAttemptsModule, CareNetworkService],
})
export class CareModule {}
