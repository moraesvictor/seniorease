import { applyDecorators } from "@nestjs/common";
import { IsOptional, IsUUID } from "class-validator";

export const IsAttempt = () =>
  applyDecorators(IsOptional(), IsUUID(undefined, { message: "Atualize a página e tente de novo." }));
