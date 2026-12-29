import { describe, expect, it, vi } from "vitest";
import { ApiError } from "./api-client";
import { createOrReplace, newAttemptId } from "./attempt";

describe("tentativa de salvar", () => {
  it("sorteia um UUID diferente a cada vez", () => {
    const ids = Array.from({ length: 50 }, newAttemptId);
    expect(new Set(ids).size).toBe(50);
    for (const id of ids) expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  });

  it("só troca o conteúdo quando o servidor diz qual registro já existe", async () => {
    const replace = vi.fn(async (id: string) => id);
    const reject = (failure: unknown) => createOrReplace(() => Promise.reject(failure), replace);
    await expect(reject(new ApiError(409, "x", { savedId: "salvo" }))).resolves.toBe("salvo");
    await expect(reject(new ApiError(409, "x", { message: "x" }))).rejects.toThrow("x");
    await expect(reject(new TypeError("fetch"))).rejects.toThrow("fetch");
    expect(replace).toHaveBeenCalledTimes(1);
  });
});
