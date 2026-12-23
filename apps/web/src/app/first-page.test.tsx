import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { startSession } from "@/modules/care/session";
import FirstPage from "./page";

const replace = vi.fn();
const router = { replace };
vi.mock("next/navigation", () => ({ useRouter: () => router }));

describe("FirstPage", () => {
  afterEach(() => {
    cleanup();
    window.localStorage.clear();
    replace.mockReset();
  });

  it("pergunta de quem é o celular", () => {
    render(<FirstPage />);
    expect(
      screen.getByRole("heading", { name: "No celular de quem está sendo instalado o SeniorEase?" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Rede de apoio/ })).toHaveAttribute("href", "/login");
    expect(screen.getByRole("link", { name: /Idoso/ })).toHaveAttribute("href", "/pair");
    expect(replace).not.toHaveBeenCalled();
  });

  it("abre Hoje no celular já conectado", async () => {
    startSession("token", "device");
    render(<FirstPage />);
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/today"));
  });
});
