import { afterEach, describe, expect, it, vi } from "vitest";
import { canReloadAlone } from "./reload";

describe("canReloadAlone", () => {
  afterEach(() => {
    window.sessionStorage.clear();
    vi.useRealTimers();
  });

  it("deixa recarregar uma vez e depois espera meia hora", () => {
    vi.useFakeTimers({ now: Date.parse("2027-03-10T10:00:00-03:00") });
    expect(canReloadAlone("new-version")).toBe(true);
    window.sessionStorage.setItem("seniorease:reloaded:new-version", String(Date.now()));
    expect(canReloadAlone("new-version")).toBe(false);
    expect(canReloadAlone("missing-file")).toBe(true);
    vi.advanceTimersByTime(29 * 60_000);
    expect(canReloadAlone("new-version")).toBe(false);
    vi.advanceTimersByTime(60_000);
    expect(canReloadAlone("new-version")).toBe(true);
  });
});
