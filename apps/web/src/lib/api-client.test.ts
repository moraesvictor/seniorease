import { afterEach, describe, expect, it, vi } from "vitest";
import { careClient } from "@/modules/care/care-client";
import { apiFetch, timeoutSignal, WAKE_TIMEOUT_MS } from "./api-client";

const dose = { medicationId: "pressao", scheduledFor: "2026-12-22T11:00:00.000Z" };
const hang = (_url: string, { signal }: RequestInit) =>
  new Promise((_resolve, reject) => signal!.addEventListener("abort", () => reject(new Error("sem resposta"))));

describe("apiFetch", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it("aceita resposta 204 sem corpo", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 204 })));

    await expect(apiFetch("/tasks/task-1", { method: "DELETE" })).resolves.toBeUndefined();
  });

  it.each([
    { name: "leitura", init: undefined, limit: 75_000 },
    { name: "gravação", init: { method: "POST" }, limit: 20_000 },
    { name: "entrada", init: { method: "POST", signal: "wake" }, limit: 75_000 },
  ])("desiste de uma $name sem resposta em $limit ms", async ({ init, limit }) => {
    vi.useFakeTimers();
    vi.stubGlobal("fetch", vi.fn(hang));
    const outcome = vi.fn();
    const request = init?.signal ? { ...init, signal: timeoutSignal(WAKE_TIMEOUT_MS) } : (init as RequestInit | undefined);
    apiFetch("/tasks", request).catch(outcome);
    await vi.advanceTimersByTimeAsync(limit - 1);
    expect(outcome).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(outcome).toHaveBeenCalled();
  });

  it.each([
    ["prévia do código", () => careClient.previewPairing("ABCD2345"), 75_000],
    ["conexão do celular", () => careClient.pairDevice("ABCD2345", "tentativa"), 75_000],
    ["prévia do convite", () => careClient.previewInvite("ABCD2345"), 75_000],
    ["aceite do convite", () => careClient.acceptInvite("ABCD2345"), 75_000],
    ["dia da pessoa", () => careClient.day("lucia"), 75_000],
    ["confirmar dose", () => careClient.confirmDose("lucia", dose), 20_000],
    ["desfazer dose", () => careClient.undoDose("lucia", dose), 20_000],
    ["adiar dose", () => careClient.snoozeDose("lucia", dose), 20_000],
    ["assumir dose", () => careClient.claimDose("lucia", dose), 20_000],
  ])("%s usa o limite certo", async (_name, send, limit) => {
    vi.useFakeTimers();
    vi.stubGlobal("fetch", vi.fn(hang));
    const outcome = vi.fn();
    (send as () => Promise<unknown>)().catch(outcome);
    await vi.advanceTimersByTimeAsync(limit - 1);
    expect(outcome).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(outcome).toHaveBeenCalled();
  });
});
