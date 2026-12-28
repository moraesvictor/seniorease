import { ForbiddenException, Injectable, NotFoundException, type ExecutionContext } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { AuthGuard } from "@nestjs/passport";
import type { RequestUser } from "./current-user.decorator";
import { DEVICE_ALLOWED } from "./device-allowed.decorator";

interface CheckedRequest {
  user: RequestUser;
  params?: { personId?: unknown };
  query?: { personId?: unknown };
  body?: { personId?: unknown };
}

@Injectable()
export class JwtAuthGuard extends AuthGuard("jwt") {
  constructor(private readonly reflector: Reflector) {
    super();
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (!(await super.canActivate(context))) return false;
    const { user, params, query, body } = context.switchToHttp().getRequest<CheckedRequest>();
    if (user.access === "account") return true;
    if (!this.reflector.get<boolean>(DEVICE_ALLOWED, context.getHandler())) {
      throw new ForbiddenException("Quem cuida de você é que faz esta mudança, no celular da rede de apoio.");
    }
    const asked = [params, query, body].map((source) => source?.personId).filter((id) => id !== undefined);
    if (asked.some((id) => id !== user.userId)) throw new NotFoundException("Pessoa não encontrada.");
    return true;
  }
}
