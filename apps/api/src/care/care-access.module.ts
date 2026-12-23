import { Module } from "@nestjs/common";
import { CareAccessService } from "./care-access.service";
import { CareEventsService } from "./care-events.service";
import { CareScheduleService } from "./care-schedule.service";

@Module({
  providers: [CareAccessService, CareEventsService, CareScheduleService],
  exports: [CareAccessService, CareEventsService, CareScheduleService],
})
export class CareAccessModule {}
