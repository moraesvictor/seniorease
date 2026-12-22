import { ServiceUnavailableException, UnauthorizedException } from "@nestjs/common";
import type { ConfigService } from "@nestjs/config";
import { OAuth2Client } from "google-auth-library";
import { GoogleIdentityService } from "./google-identity.service";

const service = (values: Record<string, string>) =>
  new GoogleIdentityService({ get: (key: string) => values[key] } as unknown as ConfigService);

const configured = { GOOGLE_CLIENT_ID: "client", GOOGLE_CLIENT_SECRET: "test-only" };

describe("GoogleIdentityService", () => {
  afterEach(() => jest.restoreAllMocks());

  const answer = (payload: object) => {
    jest.spyOn(OAuth2Client.prototype, "getToken").mockResolvedValue({ tokens: { id_token: "id" } } as never);
    return jest
      .spyOn(OAuth2Client.prototype, "verifyIdToken")
      .mockResolvedValue({ getPayload: () => payload } as never);
  };

  it("avisa quando o Google não está configurado", async () => {
    await expect(service({}).identify("code")).rejects.toBeInstanceOf(ServiceUnavailableException);
  });

  it("confere se o acesso foi feito para este app", async () => {
    const verify = answer({ sub: "1", email: "maria@example.com", email_verified: true, name: "Maria" });

    await expect(service(configured).identify("code")).resolves.toEqual({
      sub: "1",
      email: "maria@example.com",
      name: "Maria",
    });
    expect(verify).toHaveBeenCalledWith({ idToken: "id", audience: "client" });
  });

  it("recusa email não verificado", async () => {
    answer({ sub: "1", email: "maria@example.com", email_verified: false });

    await expect(service(configured).identify("code")).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it("recusa código inválido", async () => {
    jest.spyOn(OAuth2Client.prototype, "getToken").mockRejectedValue(new Error("invalid_grant") as never);

    await expect(service(configured).identify("code")).rejects.toBeInstanceOf(UnauthorizedException);
  });
});
