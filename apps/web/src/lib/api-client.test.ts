import { afterEach, describe, expect, it, vi } from "vitest";
import { apiFetch } from "./api-client";

describe("apiFetch", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it("aceita resposta 204 sem corpo", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 204 })));

    await expect(apiFetch("/tasks/task-1", { method: "DELETE" })).resolves.toBeUndefined();
  });

  it("desiste quando o servidor não responde em 20 segundos", async () => {
    vi.useFakeTimers();
    const hang = (_url: string, { signal }: RequestInit) =>
      new Promise((_resolve, reject) => signal!.addEventListener("abort", () => reject(new Error("sem resposta"))));
    vi.stubGlobal("fetch", vi.fn(hang));
    const outcome = vi.fn();
    apiFetch("/tasks").catch(outcome);
    await vi.advanceTimersByTimeAsync(19_999);
    expect(outcome).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(outcome).toHaveBeenCalled();
  });
});
