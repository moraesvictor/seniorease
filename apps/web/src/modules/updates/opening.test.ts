import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { canReloadAlone, reload } from "./reload";

vi.mock("./reload", () => ({ canReloadAlone: vi.fn(), reload: vi.fn() }));

describe("tela que não terminou de abrir", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.clearAllMocks();
  });

  it.each([
    ["recarrega uma vez", false, true, 1],
    ["não recarrega de novo", false, false, 0],
    ["não mexe na tela que abriu", true, true, 0],
  ])("%s", async (_name, opens, canReload, times) => {
    vi.mocked(canReloadAlone).mockReturnValue(canReload);
    const { markOpened, watchOpening } = await import("./opening");
    watchOpening();
    if (opens) markOpened();
    vi.advanceTimersByTime(60_000);
    expect(reload).toHaveBeenCalledTimes(times);
  });
});
