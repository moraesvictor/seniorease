import { Module } from "@nestjs/common";
import { CareAccessService } from "./care-access.service";
import { CareEventsService } from "./care-events.service";

@Module({
  providers: [CareAccessService, CareEventsService],
  exports: [CareAccessService, CareEventsService],
})
export class CareAccessModule {}
