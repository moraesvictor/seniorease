import { Body, Controller, HttpCode, Post, Req } from "@nestjs/common";
import type { Request } from "express";
import { CareDevicesService } from "./care-devices.service";
import { CodeDto } from "./dto/invite.dto";

@Controller("care/devices")
export class CarePairingController {
  constructor(private readonly devices: CareDevicesService) {}

  @Post("pair")
  @HttpCode(200)
  pair(@Req() request: Request, @Body() dto: CodeDto) {
    const forwarded = request.get("x-forwarded-for")?.split(",")[0]?.trim();
    return this.devices.pair(dto.code, forwarded || request.ip || "", request.get("user-agent"));
  }
}
