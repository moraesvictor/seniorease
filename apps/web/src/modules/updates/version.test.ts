import { afterEach, describe, expect, it, vi } from "vitest";
import { UNAUTHORIZED_EVENT } from "@/lib/api-client";
import { apiAnswers } from "./version";

describe("apiAnswers", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    window.localStorage.clear();
  });

  it.each([
    [200, true],
    [401, true],
    [500, false],
    [503, false],
  ])("com resposta %i devolve %s, sem encerrar a sessão", async (status, expected) => {
    const expired = vi.fn();
    window.addEventListener(UNAUTHORIZED_EVENT, expired);
    window.localStorage.setItem("seniorease:token", "abc");
    const request = vi.fn().mockResolvedValue(new Response(null, { status }));
    vi.stubGlobal("fetch", request);
    expect(await apiAnswers()).toBe(expected);
    expect(request.mock.calls[0]?.[1]).toMatchObject({ headers: { Authorization: "Bearer abc" } });
    expect(expired).not.toHaveBeenCalled();
    window.removeEventListener(UNAUTHORIZED_EVENT, expired);
  });

  it("sem conexão devolve falso", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("fetch")));
    expect(await apiAnswers()).toBe(false);
  });
});
