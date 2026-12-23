import type { Request } from "express";
import { clientAddress, networkOf, trustedProxies } from "./client-address";

const request = (ip: string | undefined, headers: Record<string, string> = {}) =>
  ({ ip, get: (name: string) => headers[name] }) as unknown as Request;

describe("endereço de quem chama", () => {
  it.each([
    ["203.0.113.7", "203.0.113.7"],
    ["::ffff:203.0.113.7", "203.0.113.7"],
    ["2001:db8:1:2:3:4:5:6", "2001:db8:1:2::/64"],
    ["2001:db8:1:2::9", "2001:db8:1:2::/64"],
    ["::1", "0:0:0:0::/64"],
    ["fe80::1%eth0", "fe80:0:0:0::/64"],
    ["qualquer coisa", ""],
    ["", ""],
  ])("lê %s como %s", (address, network) => {
    expect(networkOf(address)).toBe(network);
  });

  const headers = { "cf-connecting-ip": "198.51.100.4" };

  it("usa a conexão quando nada foi configurado", () => {
    expect(clientAddress(request("203.0.113.7", headers), {})).toBe("203.0.113.7");
  });

  it("no Render usa o endereço informado pela borda", () => {
    expect(clientAddress(request("10.0.0.1", headers), { RENDER: "true" })).toBe("198.51.100.4");
    expect(clientAddress(request("10.0.0.1"), { RENDER: "true" })).toBe("10.0.0.1");
  });

  it("um número de proxies definido vale mais", () => {
    expect(clientAddress(request("203.0.113.7", headers), { RENDER: "true", TRUSTED_PROXIES: "1" })).toBe("203.0.113.7");
    expect(clientAddress(request("203.0.113.7", headers), { RENDER: "true", TRUSTED_PROXIES: "0" })).toBe("203.0.113.7");
  });

  it("recusa um número de proxies inválido", () => {
    expect(trustedProxies(undefined)).toBeUndefined();
    expect(trustedProxies("")).toBeUndefined();
    expect(trustedProxies("2")).toBe(2);
    for (const value of ["-1", "1.5", "muitos", "11"]) expect(() => trustedProxies(value)).toThrow("TRUSTED_PROXIES");
  });
});
