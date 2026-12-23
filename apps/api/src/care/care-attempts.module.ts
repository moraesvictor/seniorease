import { Module } from "@nestjs/common";
import { CareAttemptsService } from "./care-attempts.service";
import { CareCodesService } from "./care-codes.service";

@Module({
  providers: [CareAttemptsService, CareCodesService],
  exports: [CareAttemptsService, CareCodesService],
})
export class CareAttemptsModule {}
