import { ConflictException } from "@nestjs/common";
import { createHash, randomUUID } from "node:crypto";

export function recordId(attemptId: string | undefined, ...owner: string[]): string {
  if (!attemptId) return randomUUID();
  const hex = createHash("sha256")
    .update(JSON.stringify([...owner, attemptId.toLowerCase()]))
    .digest("hex");
  return [hex.slice(0, 8), hex.slice(8, 12), `5${hex.slice(13, 16)}`, `a${hex.slice(17, 20)}`, hex.slice(20, 32)].join("-");
}

export const alreadySaved = (message: string, details: { savedId: string } | { savedPerson: object }) =>
  new ConflictException({ statusCode: 409, message, ...details });
