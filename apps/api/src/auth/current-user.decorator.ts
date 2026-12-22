import { createParamDecorator, type ExecutionContext } from "@nestjs/common";

export interface RequestUser {
  userId: string;
  email: string | null;
  access: "account" | "device";
}

export const CurrentUser = createParamDecorator((_data: unknown, ctx: ExecutionContext): RequestUser => {
  const request = ctx.switchToHttp().getRequest();
  return request.user;
});
