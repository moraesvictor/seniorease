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
const PREVIEW = "POST /care/devices/pair/preview";
const preview = { personName: "Lúcia Souza" };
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
    const calls = mockApi({ [PREVIEW]: preview, [PAIR]: result });
    renderPage();
    submit(" abcd-2345 ");

    await waitFor(() => expect(screen.getByRole("heading", { name: "Este celular é de Lúcia Souza?" })).toHaveFocus());
    expect(calls).toEqual([{ route: PREVIEW, body: { code: "ABCD2345" } }]);
    expect(token()).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Sim, conectar" }));
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/today"));
    expect(screen.getByRole("button", { name: "Conectando..." })).toHaveAttribute("aria-disabled", "true");
    expect(token()).toBe("device-token");
    expect(readAccess()).toBe("device");
    expect(calls.filter((call) => call.route === PAIR)).toEqual([
      { route: PAIR, body: { code: "ABCD2345", attemptId: expect.any(String) } },
    ]);
    expect(window.localStorage.getItem("seniorease:pair-attempt")).toBeNull();
  });

  it("repete a mesma tentativa quando a resposta não chega, também depois de recarregar", async () => {
    const calls = mockApi({ [PREVIEW]: preview, [PAIR]: new Response("{}", { status: 503 }) });
    renderPage();
    submit("ABCD2345");
    fireEvent.click(await screen.findByRole("button", { name: "Sim, conectar" }));
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Este celular é de Lúcia Souza?" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Não é" }));
    expect(screen.getByRole("alert")).toHaveTextContent("este celular pode ter sido conectado");
    cleanup();

    const later = mockApi({ [PAIR]: result });
    renderPage();
    submit("ABCD2345");
    fireEvent.click(await screen.findByRole("button", { name: "Sim, conectar" }));
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/today"));
    expect(later.map(({ route }) => route)).not.toContain(PREVIEW);
    expect(later[0]!.body).toEqual(calls.find(({ route }) => route === PAIR)!.body);
  });

  it("não conecta nem guarda nada quando a pessoa é outra", async () => {
    const calls = mockApi({ [PREVIEW]: preview, [PAIR]: result });
    renderPage();
    submit("ABCD2345");
    fireEvent.click(await screen.findByRole("button", { name: "Não é" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Este celular não foi conectado. O mesmo código ainda serve");
    expect(token()).toBeNull();
    expect(calls.map((call) => call.route)).toEqual([PREVIEW]);
  });

  it("volta ao código quando ele vence antes da confirmação", async () => {
    mockApi({ [PREVIEW]: preview, [PAIR]: new Response("{}", { status: 400 }) });
    renderPage();
    submit("ABCD2345");
    fireEvent.click(await screen.findByRole("button", { name: "Sim, conectar" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Este código não funciona.");
    expect(screen.getByRole("button", { name: "Continuar" })).toBeEnabled();
    expect(token()).toBeNull();
  });

  it("lê o código do link e limpa o endereço", async () => {
    window.history.replaceState(null, "", "/pair#ABCD2345");
    const calls = mockApi({ [PREVIEW]: preview });
    renderPage();
    expect(window.location.hash).toBe("");
    expect(await screen.findByRole("heading", { name: "Este celular é de Lúcia Souza?" })).toBeInTheDocument();
    expect(calls.map((call) => call.route)).toEqual([PREVIEW]);
  });

  it("explica código incompleto, recusado e excesso de tentativas", async () => {
    const calls = mockApi({ [PREVIEW]: new Response("{}", { status: 400 }) });
    renderPage();
    submit("ABC");
    expect(screen.getByRole("alert")).toHaveTextContent("O código tem 8 letras e números");
    expect(calls).toHaveLength(0);
    submit("ABCD2345");
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("Este código não funciona."));
    mockApi({ [PREVIEW]: new Response("{}", { status: 429 }) });
    submit("ABCD2345");
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("Muitas tentativas"));
  });
});
