import { SetMetadata } from "@nestjs/common";

export const DEVICE_ALLOWED = "seniorease:device-allowed";

export const DeviceAllowed = () => SetMetadata(DEVICE_ALLOWED, true);
