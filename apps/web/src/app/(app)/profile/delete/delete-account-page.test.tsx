import { DEFAULT_ACCESSIBILITY_SETTINGS } from "@seniorease/domain";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AccessibilityProvider } from "@/accessibility/accessibility-provider";
import { mockApi } from "@/modules/care/testing";
import DeleteAccountPage from "./page";

const router = { replace: vi.fn(), push: vi.fn() };
vi.mock("next/navigation", () => ({ useRouter: () => router }));

const DELETE = "DELETE /profile";
const profile = {
  id: "ana",
  name: "Ana",
  email: "ana@example.com",
  hasPassword: true,
  accessibilitySettings: DEFAULT_ACCESSIBILITY_SETTINGS,
  reminderPreferences: { enabled: true, dailySummary: true, beforeEachStep: false },
};
const done = () => new Response(null, { status: 204 });
const refused = (status: number, body: object) => new Response(JSON.stringify(body), { status });
const stored = (key: string) => window.localStorage.getItem(`seniorease:${key}`);

async function submit(label: string, value: string) {
  fireEvent.change(await screen.findByLabelText(label), { target: { value } });
  fireEvent.click(screen.getByRole("button", { name: "Excluir minha conta" }));
}

function renderPage() {
  render(
    <AccessibilityProvider>
      <DeleteAccountPage />
    </AccessibilityProvider>,
  );
}

describe("DeleteAccountPage", () => {
  beforeEach(() => {
    window.localStorage.setItem("seniorease:token", "token");
    window.localStorage.setItem("seniorease:access", "account");
    window.localStorage.setItem("seniorease:family-person", "lucia");
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    window.localStorage.clear();
    router.replace.mockReset();
  });

  it("exclui com a senha, encerra a sessão e mostra a confirmação", async () => {
    const calls = mockApi({ "GET /profile": profile, [DELETE]: done() });
    renderPage();
    await submit("Para confirmar, digite sua senha", "");
    expect(screen.getByRole("alert")).toHaveTextContent("Digite sua senha");
    expect(calls.some((call) => call.route === DELETE)).toBe(false);

    await submit("Para confirmar, digite sua senha", "senha-da-ana");
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/account-deleted"));
    expect(calls.find((call) => call.route === DELETE)?.body).toEqual({ password: "senha-da-ana" });
    expect([stored("token"), stored("access"), stored("family-person")]).toEqual([null, null, null]);
  });

  it("explica quando o perfil não abre e deixa tentar de novo", async () => {
    mockApi({ "GET /profile": refused(503, {}) });
    renderPage();
    expect(await screen.findByRole("alert")).toHaveTextContent("Não foi possível carregar seu perfil");
    mockApi({ "GET /profile": profile });
    fireEvent.click(screen.getByRole("button", { name: "Tentar de novo" }));
    expect(await screen.findByLabelText("Para confirmar, digite sua senha")).toBeInTheDocument();
  });

  it("pede o email quando a conta é do Google", async () => {
    const calls = mockApi({ "GET /profile": { ...profile, hasPassword: false }, [DELETE]: done() });
    renderPage();
    await submit("Para confirmar, digite o email da conta: ana@example.com", "ana@example.com");
    await waitFor(() => expect(router.replace).toHaveBeenCalled());
    expect(calls.find((call) => call.route === DELETE)?.body).toEqual({ email: "ana@example.com" });
  });

  it("explica a senha errada e mantém a sessão", async () => {
    mockApi({ "GET /profile": profile, [DELETE]: refused(403, { message: "A senha não confere." }) });
    renderPage();
    await submit("Para confirmar, digite sua senha", "errada");
    expect(await screen.findByRole("alert")).toHaveTextContent("A senha não confere.");
    expect(stored("token")).toBe("token");
    expect(router.replace).not.toHaveBeenCalled();
  });

  it("oferece escolher outra pessoa responsável ou excluir quem ficaria sem ninguém", async () => {
    const people = [
      { personId: "lucia", name: "Lúcia" },
      { personId: "jorge", name: "Jorge" },
    ];
    mockApi({ "GET /profile": profile, [DELETE]: refused(409, { message: "x", people }) });
    renderPage();
    await submit("Para confirmar, digite sua senha", "senha-da-ana");
    await waitFor(() => expect(screen.getByRole("heading", { name: "Sua conta ainda não foi excluída" })).toHaveFocus());
    expect(screen.getByText(/Só você é responsável por Lúcia e Jorge/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Excluir Lúcia" })).toHaveAttribute("href", "/family/delete-person");
    const choose = screen.getByRole("link", { name: "Escolher responsável por Jorge" });
    expect(choose).toHaveAttribute("href", "/family/network");
    fireEvent.click(choose);
    expect(stored("family-person")).toBe("jorge");
    fireEvent.click(screen.getByRole("button", { name: "Já resolvi, continuar" }));
    expect(screen.getByLabelText("Para confirmar, digite sua senha")).toHaveValue("");
  });
});
