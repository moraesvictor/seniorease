import { Body, Controller, Headers, HttpCode, Post } from "@nestjs/common";
import { ClientAddress } from "../auth/client-address";
import { CareDevicesService } from "./care-devices.service";
import { CodeDto, PairDto } from "./dto/invite.dto";

@Controller("care/devices")
export class CarePairingController {
  constructor(private readonly devices: CareDevicesService) {}

  @Post("pair/preview")
  @HttpCode(200)
  preview(@ClientAddress() client: string, @Body() dto: CodeDto) {
    return this.devices.preview(dto.code, client);
  }

  @Post("pair")
  @HttpCode(200)
  pair(
    @ClientAddress() client: string,
    @Headers("user-agent") userAgent: string | undefined,
    @Body() dto: PairDto,
  ) {
    return this.devices.pair(dto, client, userAgent);
  }
}
