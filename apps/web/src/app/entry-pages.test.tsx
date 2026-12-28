import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AccessibilityProvider } from "@/accessibility/accessibility-provider";
import { mockApi } from "@/modules/care/testing";
import LoginPage from "./login/page";
import RegisterPage from "./register/page";

const push = vi.fn();
const router = { push };
vi.mock("next/navigation", () => ({ useRouter: () => router }));

const cases = [
  { name: "entrar", Page: LoginPage, route: "POST /auth/login", idle: "Entrar", busy: "Entrando..." },
  { name: "criar conta", Page: RegisterPage, route: "POST /auth/register", idle: "Criar conta", busy: "Criando conta..." },
];

describe.each(cases)("$name", ({ Page, route, idle, busy }) => {
  function submit() {
    render(
      <AccessibilityProvider>
        <Page />
      </AccessibilityProvider>,
    );
    const name = screen.queryByLabelText("Nome completo");
    if (name) fireEvent.change(name, { target: { value: "Ana" } });
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "ana@example.com" } });
    fireEvent.change(screen.getByLabelText(/^Senha/), { target: { value: "senha-ficticia" } });
    fireEvent.click(screen.getByRole("button", { name: idle }));
  }

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    window.localStorage.clear();
    push.mockReset();
  });

  it("continua trabalhando até a próxima tela e não envia duas vezes", async () => {
    const calls = mockApi({ [route]: { accessToken: "token" } });
    submit();
    await waitFor(() => expect(push).toHaveBeenCalledWith("/family"));
    const button = screen.getByRole("button", { name: busy });
    expect(button).toHaveAttribute("aria-disabled", "true");
    fireEvent.click(button);
    expect(calls.filter((call) => call.route === route)).toHaveLength(1);
  });

  it("volta ao normal quando dá erro", async () => {
    mockApi({ [route]: new Response("{}", { status: 503 }) });
    submit();
    expect(await screen.findByRole("alert")).toHaveTextContent("está com um problema agora");
    expect(screen.getByRole("button", { name: idle })).toHaveAttribute("aria-disabled", "false");
    expect(push).not.toHaveBeenCalled();
  });
});
