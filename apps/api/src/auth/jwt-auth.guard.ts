import { ForbiddenException, Injectable, type ExecutionContext } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { AuthGuard } from "@nestjs/passport";
import type { RequestUser } from "./current-user.decorator";
import { DEVICE_ALLOWED } from "./device-allowed.decorator";

@Injectable()
export class JwtAuthGuard extends AuthGuard("jwt") {
  constructor(private readonly reflector: Reflector) {
    super();
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (!(await super.canActivate(context))) return false;
    const { user } = context.switchToHttp().getRequest<{ user: RequestUser }>();
    if (user.access !== "account" && !this.reflector.get<boolean>(DEVICE_ALLOWED, context.getHandler())) {
      throw new ForbiddenException("Quem cuida de você é que faz esta mudança, no celular da rede de apoio.");
    }
    return true;
  }
}
