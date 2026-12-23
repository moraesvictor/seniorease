import { createParamDecorator, type ExecutionContext } from "@nestjs/common";
import type { Request } from "express";
import { isIP, isIPv4 } from "node:net";

const EDGE_HEADER = "cf-connecting-ip";
const IPV6_NETWORK_GROUPS = 4;

export function trustedProxies(value: string | undefined): number | undefined {
  if (value === undefined || value.trim() === "") return undefined;
  const count = Number(value);
  if (!Number.isInteger(count) || count < 0 || count > 10) {
    throw new Error("TRUSTED_PROXIES must be a whole number from 0 to 10.");
  }
  return count;
}

export function networkOf(address: string): string {
  const plain = address.trim().replace(/%.*$/, "").replace(/^::ffff:(?=\d+\.)/i, "");
  if (isIPv4(plain)) return plain;
  if (!isIP(plain)) return "";
  const canonical = new URL(`http://[${plain}]`).hostname.slice(1, -1);
  const [head = "", tail = ""] = canonical.split("::");
  const start = head ? head.split(":") : [];
  const end = tail ? tail.split(":") : [];
  const middle = canonical.includes("::") ? Array<string>(8 - start.length - end.length).fill("0") : [];
  return `${[...start, ...middle, ...end].slice(0, IPV6_NETWORK_GROUPS).join(":")}::/64`;
}

export function clientAddress(request: Request, env: NodeJS.ProcessEnv = process.env): string {
  const usesEdgeHeader = trustedProxies(env.TRUSTED_PROXIES) === undefined && env.RENDER === "true";
  const fromEdge = usesEdgeHeader ? networkOf(request.get(EDGE_HEADER) ?? "") : "";
  return fromEdge || networkOf(request.ip ?? "") || "unknown";
}

export const ClientAddress = createParamDecorator((_data: unknown, context: ExecutionContext): string =>
  clientAddress(context.switchToHttp().getRequest<Request>()),
);
