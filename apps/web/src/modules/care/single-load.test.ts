import { afterEach, describe, expect, it, vi } from "vitest";
import { singleLoad } from "./single-load";

function pending() {
  let finish = () => {};
  const promise = new Promise<void>((resolve) => (finish = resolve));
  return { promise, finish: () => finish() };
}

describe("singleLoad", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("junta os pedidos enquanto um está aberto e depois aceita outro", async () => {
    const loads = singleLoad();
    const { promise, finish } = pending();
    const task = vi.fn(() => promise);
    const first = loads.run(task);
    expect(loads.run(task)).toBe(first);
    expect(task).toHaveBeenCalledTimes(1);
    finish();
    await first;
    void loads.run(task);
    expect(task).toHaveBeenCalledTimes(2);
  });

  it("troca um pedido que ficou aberto enquanto o aparelho dormia", async () => {
    vi.useFakeTimers();
    const loads = singleLoad();
    const old = pending();
    const results: string[] = [];
    const first = loads.run(async (isCurrent) => {
      await old.promise;
      if (isCurrent()) results.push("antigo");
    });
    vi.setSystemTime(Date.now() + 12 * 3_600_000);
    const second = loads.run(async (isCurrent) => {
      await Promise.resolve();
      if (isCurrent()) results.push("novo");
    });
    old.finish();
    await Promise.all([first, second]);
    expect(results).toEqual(["novo"]);
  });

  it("não deixa um pedido cancelado valer nem fechar o novo", async () => {
    const loads = singleLoad();
    const old = pending();
    const results: boolean[] = [];
    const first = loads.run(async (isCurrent) => {
      await old.promise;
      results.push(isCurrent());
    });
    loads.cancel();
    const second = loads.run(() => new Promise(() => undefined));
    old.finish();
    await first;
    expect(results).toEqual([false]);
    expect(loads.run(vi.fn())).toBe(second);
  });
});
