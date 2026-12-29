import { describe, expect, it } from "vitest";
import { contentPolicy } from "./content-policy";

describe("contentPolicy", () => {
  it("libera a API, a fonte e a janela do Google", () => {
    const policy = contentPolicy("abc", "https://api.example.com/base", false);
    expect(policy).toContain("script-src 'self' 'nonce-abc' https://accounts.google.com/gsi/client;");
    expect(policy).toContain("connect-src 'self' https://api.example.com https://accounts.google.com/gsi/;");
    expect(policy).toContain("font-src 'self'");
    expect(policy).toContain("worker-src 'self';");
    expect(policy).toContain("manifest-src 'self';");
    expect(policy).toContain("default-src 'self';");
    expect(policy).not.toContain("unsafe-eval");
  });
});
