import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api-client";
import { entryError } from "./entry-error";

const answer = (status: number, message?: string | string[]) =>
  entryError(new ApiError(status, "x", message === undefined ? undefined : { message }), "Confira os dados.");

describe("entryError", () => {
  afterEach(() => vi.restoreAllMocks());

  it("fala da conexão quando não há resposta", () => {
    expect(entryError(new TypeError("x"), "")).toContain("Não foi possível conectar");
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    expect(entryError(new TypeError("x"), "")).toContain("sem internet");
  });

  it("separa servidor com problema, espera, email repetido e dados errados", () => {
    expect(answer(502, "Bad Gateway")).toContain("está com um problema agora");
    expect(answer(429, "Espere 15 minutos.")).toBe("Espere 15 minutos.");
    expect(answer(409, "Já existe uma conta com este email.")).toBe("Já existe uma conta com este email.");
    expect(answer(400, ["Informe um email válido.", "Outra"])).toBe("Informe um email válido.");
    expect(answer(401, "Email ou senha incorretos.")).toBe("Confira os dados.");
    expect(answer(400)).toBe("Confira os dados.");
  });
});
