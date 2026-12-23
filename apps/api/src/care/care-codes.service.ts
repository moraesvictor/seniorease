import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { createHmac, randomInt } from "node:crypto";

const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const CODE_LENGTH = 8;

export type CodePurpose = "invite" | "pairing" | "client" | "account";

@Injectable()
export class CareCodesService {
  constructor(private readonly config: ConfigService) {}

  generate(): string {
    return Array.from({ length: CODE_LENGTH }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");
  }

  hash(purpose: CodePurpose, value: string): string {
    return createHmac("sha256", this.config.getOrThrow<string>("JWT_SECRET"))
      .update(`care:${purpose}:${value}`)
      .digest("hex");
  }
}
