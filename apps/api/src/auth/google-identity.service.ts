import { Injectable, ServiceUnavailableException, UnauthorizedException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { OAuth2Client } from "google-auth-library";

export interface GoogleIdentity {
  sub: string;
  email: string;
  name: string;
}

@Injectable()
export class GoogleIdentityService {
  constructor(private readonly config: ConfigService) {}

  async identify(code: string): Promise<GoogleIdentity> {
    const clientId = this.config.get<string>("GOOGLE_CLIENT_ID");
    const clientSecret = this.config.get<string>("GOOGLE_CLIENT_SECRET");
    if (!clientId || !clientSecret) {
      throw new ServiceUnavailableException("A entrada com o Google não está disponível agora.");
    }

    const client = new OAuth2Client(clientId, clientSecret, "postmessage");
    const payload = await this.readPayload(client, clientId, code);
    if (!payload?.sub || !payload.email || !payload.email_verified) {
      throw new UnauthorizedException("Não foi possível confirmar sua conta do Google.");
    }

    return { sub: payload.sub, email: payload.email, name: payload.name ?? payload.email };
  }

  private async readPayload(client: OAuth2Client, clientId: string, code: string) {
    try {
      const { tokens } = await client.getToken(code);
      if (!tokens.id_token) return undefined;
      const ticket = await client.verifyIdToken({ idToken: tokens.id_token, audience: clientId });
      return ticket.getPayload();
    } catch {
      throw new UnauthorizedException("Não foi possível confirmar sua conta do Google.");
    }
  }
}
