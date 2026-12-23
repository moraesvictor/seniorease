import { Body, Controller, HttpCode, Post, Req } from "@nestjs/common";
import type { Request } from "express";
import { CareDevicesService } from "./care-devices.service";
import { CodeDto } from "./dto/invite.dto";

@Controller("care/devices")
export class CarePairingController {
  constructor(private readonly devices: CareDevicesService) {}

  @Post("pair/preview")
  @HttpCode(200)
  preview(@Req() request: Request, @Body() dto: CodeDto) {
    return this.devices.preview(dto.code, this.clientOf(request));
  }

  @Post("pair")
  @HttpCode(200)
  pair(@Req() request: Request, @Body() dto: CodeDto) {
    return this.devices.pair(dto.code, this.clientOf(request), request.get("user-agent"));
  }

  private clientOf(request: Request): string {
    return request.get("x-forwarded-for")?.split(",")[0]?.trim() || request.ip || "";
  }
}
