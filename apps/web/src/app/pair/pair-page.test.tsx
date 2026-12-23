import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AccessibilityProvider } from "@/accessibility/accessibility-provider";
import { readAccess } from "@/modules/care/session";
import { mockApi } from "@/modules/care/testing";
import PairPage from "./page";

const replace = vi.fn();
const router = { replace, push: vi.fn() };
vi.mock("next/navigation", () => ({ useRouter: () => router }));

const PAIR = "POST /care/devices/pair";
const result = { accessToken: "device-token", personId: "lucia", personName: "Lúcia Souza" };
const token = () => window.localStorage.getItem("seniorease:token");

function renderPage() {
  render(
    <AccessibilityProvider>
      <PairPage />
    </AccessibilityProvider>,
  );
}

function submit(code: string) {
  fireEvent.change(screen.getByLabelText(/Código de 8/), { target: { value: code } });
  fireEvent.click(screen.getByRole("button", { name: "Continuar" }));
}

describe("PairPage", () => {
  beforeEach(() => window.history.replaceState(null, "", "/pair"));

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    window.localStorage.clear();
    replace.mockReset();
  });

  it("conecta o celular só depois de conferir o nome", async () => {
    const calls = mockApi({ [PAIR]: result });
    renderPage();
    submit(" abcd-2345 ");

    expect(await screen.findByRole("heading", { name: "Este celular é de Lúcia Souza?" })).toHaveFocus();
    expect(calls.find((call) => call.route === PAIR)?.body).toEqual({ code: "ABCD2345" });
    expect(token()).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Sim, conectar" }));
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/today"));
    expect(token()).toBe("device-token");
    expect(readAccess()).toBe("device");
  });

  it("não guarda nada quando a pessoa é outra", async () => {
    mockApi({ [PAIR]: result });
    renderPage();
    submit("ABCD2345");
    fireEvent.click(await screen.findByRole("button", { name: "Não é" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Este celular não foi conectado.");
    expect(token()).toBeNull();
  });

  it("lê o código do link e limpa o endereço", async () => {
    window.history.replaceState(null, "", "/pair#ABCD2345");
    const calls = mockApi({ [PAIR]: result });
    renderPage();
    expect(window.location.hash).toBe("");
    expect(await screen.findByRole("heading", { name: "Este celular é de Lúcia Souza?" })).toBeInTheDocument();
    expect(calls.filter((call) => call.route === PAIR)).toHaveLength(1);
  });

  it("explica código incompleto, recusado e excesso de tentativas", async () => {
    const calls = mockApi({ [PAIR]: new Response("{}", { status: 400 }) });
    renderPage();
    submit("ABC");
    expect(screen.getByRole("alert")).toHaveTextContent("O código tem 8 letras e números");
    expect(calls).toHaveLength(0);
    submit("ABCD2345");
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("Este código não funciona."));
    mockApi({ [PAIR]: new Response("{}", { status: 429 }) });
    submit("ABCD2345");
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("Muitas tentativas"));
  });
});
