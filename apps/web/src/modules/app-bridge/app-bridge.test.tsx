import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GoogleSignIn } from "@/components/google-sign-in";
import { CareProvider } from "@/modules/care/care-provider";
import { signOut, startSession } from "@/modules/care/session";
import { makeDay, makeDose, makeOverview, mockApi, renderWithCare } from "@/modules/care/testing";
import { AlarmCard, AlarmNotice } from "./alarm-card";
import { announceDay, announceSessionEnd, isInsideApp } from "./app-bridge";

const router = { replace: vi.fn(), push: vi.fn() };
vi.mock("next/navigation", () => ({ useRouter: () => router, usePathname: () => "/today" }));

const postMessage = vi.fn();
const sent = () => postMessage.mock.calls.map(([message]) => JSON.parse(message as string));
const fromApp = (detail: unknown) =>
  act(() => void window.dispatchEvent(new CustomEvent("seniorease:app", { detail })));

function openProvider() {
  render(<CareProvider>conteúdo</CareProvider>);
}

describe("ponte com o aplicativo", () => {
  beforeEach(() => {
    window.SeniorEaseApp = { platform: "android", version: "1.0.0" };
    window.ReactNativeWebView = { postMessage };
    announceSessionEnd();
    postMessage.mockReset();
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    window.localStorage.clear();
    delete window.SeniorEaseApp;
    delete window.ReactNativeWebView;
  });

  it("só fala quando as duas partes do aplicativo existem", () => {
    expect(isInsideApp()).toBe(true);
    delete window.SeniorEaseApp;
    expect(isInsideApp()).toBe(false);
    announceSessionEnd();
    expect(postMessage).not.toHaveBeenCalled();
    window.SeniorEaseApp = { platform: "android", version: "1.0.0" };
    delete window.ReactNativeWebView;
    expect(isInsideApp()).toBe(false);
  });

  it("manda o acesso do celular uma vez e avisa quando ele acaba", async () => {
    mockApi({ "GET /care/me": makeOverview() });
    startSession("token-do-celular", "device");
    openProvider();
    const session = { type: "session", access: "device", token: "token-do-celular", personId: "lucia" };
    await waitFor(() => expect(sent()).toEqual([session]));
    signOut();
    signOut();
    expect(sent()).toEqual([session, { type: "session", access: null }]);
  });

  it("nunca manda o acesso da conta, mesmo se o navegador achar que é um celular", async () => {
    mockApi({ "GET /care/me": makeOverview({ access: "account" }) });
    startSession("token-da-conta", "device");
    openProvider();
    await waitFor(() => expect(sent()).toEqual([{ type: "session", access: "account" }]));
    expect(JSON.stringify(sent())).not.toContain("token-da-conta");
  });

  it("não manda nada se a pessoa trocou de acesso enquanto carregava", async () => {
    let answer: (overview: unknown) => void = () => undefined;
    mockApi({ "GET /care/me": () => new Promise((resolve) => (answer = resolve)) });
    startSession("token-do-celular", "device");
    openProvider();
    await waitFor(() => expect(fetch).toHaveBeenCalled());
    startSession("token-da-conta", "account");
    await act(async () => answer(makeOverview()));
    expect(sent()).toEqual([]);
  });

  it("sem acesso guardado, não manda o aplicativo cancelar os alarmes", async () => {
    openProvider();
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/login"));
    expect(sent()).toEqual([]);
  });

  it("avisa que o dia mudou só quando muda algo que importa para o alarme", () => {
    announceDay(makeDay([makeDose({ status: "later" })]));
    announceDay(makeDay([makeDose({ status: "now" })]));
    expect(sent()).toEqual([]);
    announceDay(makeDay([makeDose({ time: "09:00", scheduledFor: "2026-12-22T12:00:00.000Z" })]));
    expect(sent()).toEqual([{ type: "doses-changed" }]);
  });

  it("explica o que falta em palavras simples e ignora mensagens estranhas", () => {
    renderWithCare(
      <>
        <AlarmCard />
        <AlarmNotice />
      </>,
    );
    expect(screen.getByText(/Ainda não sabemos/)).toBeInTheDocument();
    for (const strange of [null, undefined, "x", { type: "outro" }]) fromApp(strange);
    expect(screen.getByText(/Ainda não sabemos/)).toBeInTheDocument();

    fromApp({ type: "alarm-status", ready: false, problems: ["battery", "desconhecido"] });
    expect(screen.getAllByRole("listitem").map((item) => item.textContent)).toEqual([
      "Deixar o SeniorEase funcionar com o celular parado.",
    ]);
    expect(screen.getByRole("region", { name: "O alarme pode não tocar" })).toBeInTheDocument();
    fromApp({ type: "alarm-status", ready: true, problems: [] });
    expect(screen.getByText("Tudo certo. O alarme está pronto para tocar.")).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "O alarme pode não tocar" })).toBeNull();
    fromApp({ type: "alarm-status", ready: false });
    expect(screen.getByRole("region", { name: "O alarme pode não tocar" })).toBeInTheDocument();
  });

  it("troca o botão do Google por uma explicação e não carrega o Google", () => {
    vi.stubEnv("NEXT_PUBLIC_GOOGLE_CLIENT_ID", "client");
    renderWithCare(<GoogleSignIn />);
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.getByText(/abra o SeniorEase no navegador/)).toBeInTheDocument();
    expect(document.querySelector("script[src*='accounts.google.com']")).toBeNull();
  });
});
