import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { canReloadAlone, reload } from "@/modules/updates/reload";
import ErrorPage from "./error";

vi.mock("@/modules/updates/reload", () => ({ canReloadAlone: vi.fn(), reload: vi.fn() }));

const missingFile = Object.assign(new Error("Loading chunk 12 failed."), { name: "ChunkLoadError" });

describe("tela de erro", () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("recarrega uma vez quando falta um arquivo da versão antiga", () => {
    vi.mocked(canReloadAlone).mockReturnValue(true);
    render(<ErrorPage error={missingFile} />);
    expect(reload).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("heading")).toHaveTextContent("Atualizando o SeniorEase");
  });

  it.each([
    ["o arquivo continua faltando", missingFile, false],
    ["o erro é outro", new Error("x"), true],
  ])("oferece saída quando %s", (_name, error, canReload) => {
    vi.mocked(canReloadAlone).mockReturnValue(canReload);
    render(<ErrorPage error={error} />);
    expect(reload).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Tentar de novo" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Ir para o início" })).toHaveAttribute("href", "/open");
  });
});
