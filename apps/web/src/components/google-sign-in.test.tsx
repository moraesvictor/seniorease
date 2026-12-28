import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GoogleSignIn } from "./google-sign-in";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("@/accessibility/use-accessibility", () => ({
  useAccessibility: () => ({ syncFromAccount: vi.fn().mockResolvedValue(undefined) }),
}));

type Options = {
  state: string;
  callback: (response: object) => void;
  error_callback: (error: { type: string }) => void;
};

let options: Options | undefined;

async function openGoogle() {
  render(<GoogleSignIn />);
  await Promise.resolve();
  fireEvent.click(await screen.findByRole("button", { name: "Continuar com o Google" }));
  await waitFor(() => expect(options).toBeDefined());
  return options as Options;
}

describe("GoogleSignIn", () => {
  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_GOOGLE_CLIENT_ID", "client");
    window.google = {
      accounts: {
        oauth2: {
          initCodeClient: (received) => {
            options = received as Options;
            return { requestCode: () => undefined };
          },
        },
      },
    };
  });

  afterEach(() => {
    cleanup();
    options = undefined;
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    window.localStorage.clear();
    push.mockReset();
  });

  it("some quando o Google não está configurado", () => {
    vi.stubEnv("NEXT_PUBLIC_GOOGLE_CLIENT_ID", "");
    const { container } = render(<GoogleSignIn />);
    expect(container.innerHTML).toBe("");
  });

  it("entra e abre a família", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({ accessToken: "abc" }))));
    const google = await openGoogle();
    google.callback({ code: "code", state: google.state });
    await waitFor(() => expect(push).toHaveBeenCalledWith("/family"));
    expect(window.localStorage.getItem("seniorease:token")).toBe("abc");
    expect(screen.getByRole("button", { name: "Entrando..." })).toBeDisabled();
  });

  it("recusa resposta que não veio deste pedido", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const google = await openGoogle();
    google.callback({ code: "code", state: "outro" });
    expect((await screen.findByRole("alert")).textContent).toContain("Não foi possível entrar");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("explica quando o email já tem conta com senha", async () => {
    const message = "Você já tem uma conta com este email. Entre com sua senha.";
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({ message }), { status: 409 })));
    const google = await openGoogle();
    google.callback({ code: "code", state: google.state });
    expect((await screen.findByRole("alert")).textContent).toBe(message);
    expect(screen.getByRole("button", { name: "Continuar com o Google" })).toBeEnabled();
  });

  it("não mostra erro quando a pessoa fecha a janela", async () => {
    const google = await openGoogle();
    google.error_callback({ type: "popup_closed" });
    await screen.findByRole("button", { name: "Continuar com o Google" });
    expect(screen.queryByRole("alert")).toBeNull();
  });
});
