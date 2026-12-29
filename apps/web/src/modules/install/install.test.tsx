import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AccessibilityProvider } from "@/accessibility/accessibility-provider";
import DashboardPage from "@/app/(app)/dashboard/page";
import FirstPage from "@/app/page";
import PairPage from "@/app/pair/page";
import { startSession } from "@/modules/care/session";
import { mockApi, renderWithCare } from "@/modules/care/testing";
import { InstallGuide } from "./install-guide";
import { readInstallState } from "./install-state";
import { offerInstall, openFromIcon, pretendAgent, resetInstall, startCapture } from "./testing";

const router = { replace: vi.fn(), push: vi.fn() };
vi.mock("next/navigation", () => ({ useRouter: () => router }));

const heading = (name: string) => screen.queryByRole("heading", { name });
const see = () => screen.queryByRole("link", { name: "Ver como instalar" });
const steps = () => screen.getAllByRole("listitem").map((item) => item.textContent);

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  resetInstall();
  router.replace.mockReset();
});

describe("captura do convite do navegador", () => {
  it("guarda o convite que chega antes de a tela montar", () => {
    pretendAgent("androidChrome");
    startCapture();
    const { event } = offerInstall("accepted");
    expect(event.defaultPrevented).toBe(true);
    render(<InstallGuide />);
    expect(screen.getByRole("button", { name: "Instalar" })).toBeInTheDocument();
  });

  it("lembra que já foi instalado e volta atrás se o navegador oferecer de novo", () => {
    startCapture();
    window.dispatchEvent(new Event("appinstalled"));
    expect(readInstallState()).toMatchObject({ wasInstalled: true, justInstalled: true, canPrompt: false });
    offerInstall("accepted");
    expect(readInstallState()).toMatchObject({ wasInstalled: false, justInstalled: false, canPrompt: true });
  });
});

describe("InstallGuide", () => {
  beforeEach(startCapture);

  it("instala pelo botão e avisa quando termina", async () => {
    pretendAgent("androidChrome");
    const { calls } = offerInstall("accepted");
    render(<InstallGuide />);
    fireEvent.click(screen.getByRole("button", { name: "Instalar" }));
    expect(await screen.findByRole("heading", { name: "O celular está instalando" })).toBeInTheDocument();
    expect(calls).toEqual(["prompt"]);
    await waitFor(() => expect(screen.getByRole("heading", { level: 1 })).toHaveFocus());
    act(() => void window.dispatchEvent(new Event("appinstalled")));
    expect(heading("SeniorEase instalado")).toBeInTheDocument();
  });

  it("mostra os passos quando a pessoa desiste no aviso do navegador", async () => {
    pretendAgent("androidChrome");
    offerInstall("dismissed");
    render(<InstallGuide />);
    fireEvent.click(screen.getByRole("button", { name: "Instalar" }));
    expect(await screen.findByText(/Não foi instalado/)).toBeInTheDocument();
    expect(heading("Passo a passo no Android")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Instalar" })).not.toBeInTheDocument();
  });

  it("no Android sem o botão, espera um pouco e mostra os nomes do menu", () => {
    vi.useFakeTimers();
    pretendAgent("androidChrome");
    render(<InstallGuide />);
    expect(heading("Passo a passo no Android")).not.toBeInTheDocument();
    act(() => void vi.advanceTimersByTime(2_000));
    expect(heading("Passo a passo no Android")).toBeInTheDocument();
    expect(steps()[1]).toContain("Instalar e criar atalho");
    expect(heading("Tem o aplicativo antigo?")).toBeInTheDocument();
  });

  it("no iPhone, ensina o Safari e a ordem certa para o celular do idoso", () => {
    pretendAgent("iphoneSafari");
    render(<InstallGuide />);
    expect(steps().slice(0, 4).join(" ")).toMatch(/Compartilhar.*Adicionar à Tela de Início.*Abrir como App da Web.*Adicionar/);
    expect(heading("Se este iPhone é do idoso")).toBeInTheDocument();
    expect(screen.queryByText(/já está conectado aqui no navegador/)).not.toBeInTheDocument();
    expect(heading("Tem o aplicativo antigo?")).not.toBeInTheDocument();
  });

  it("avisa o iPhone já conectado que o ícone vai precisar de outro código", () => {
    pretendAgent("iphoneSafari");
    startSession("token", "device");
    render(<InstallGuide />);
    expect(screen.getByText(/já está conectado aqui no navegador/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Voltar para Ajustes" })).toHaveAttribute("href", "/dashboard");
  });

  it("dentro de outro aplicativo, manda abrir no navegador e copia o endereço", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("navigator", Object.assign(window.navigator, { clipboard: { writeText } }));
    pretendAgent("iphoneWhatsApp");
    render(<InstallGuide />);
    expect(heading("Abra no navegador primeiro")).toBeInTheDocument();
    expect(heading("Depois de instalar")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Copiar endereço" }));
    expect(await screen.findByText("Endereço copiado. Abra o Safari e cole.")).toBeInTheDocument();
    expect(writeText).toHaveBeenCalledWith(`${window.location.origin}/install`);
  });

  it("no computador, mostra o QR code mesmo se o navegador oferecer instalar", () => {
    pretendAgent("windows", 0);
    offerInstall("accepted");
    render(<InstallGuide />);
    expect(screen.getByRole("img", { name: "QR code que abre a tela Instalar no celular" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Instalar" })).not.toBeInTheDocument();
  });

  it("lembra quem já instalou de procurar o ícone", () => {
    pretendAgent("androidSamsung");
    window.localStorage.setItem("seniorease:installed", "true");
    render(<InstallGuide />);
    expect(screen.getByText(/Você já instalou neste celular/)).toBeInTheDocument();
  });

  it("aberto pelo ícone, não pede para instalar", () => {
    pretendAgent("iphoneSafari");
    openFromIcon();
    render(<InstallGuide />);
    expect(heading("O SeniorEase já está instalado")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Continuar" })).toHaveAttribute("href", "/");
  });
});

describe("dentro do aplicativo", () => {
  afterEach(() => {
    delete window.SeniorEaseApp;
    delete window.ReactNativeWebView;
  });

  it("não convida nem ensina a instalar", () => {
    pretendAgent("androidWindow");
    window.SeniorEaseApp = { platform: "android", version: "1.0.0" };
    window.ReactNativeWebView = { postMessage: vi.fn() };
    render(<FirstPage />);
    expect(see()).not.toBeInTheDocument();
    cleanup();
    renderWithCare(<DashboardPage />);
    expect(see()).not.toBeInTheDocument();
    cleanup();
    render(<InstallGuide />);
    expect(heading("O SeniorEase já está instalado")).toBeInTheDocument();
    expect(screen.queryByText(/navegador|aplicativo antigo/)).not.toBeInTheDocument();
  });
});

describe("convites", () => {
  it("o da primeira tela some para sempre quando dispensado", () => {
    pretendAgent("androidChrome");
    render(<FirstPage />);
    expect(see()).toHaveAttribute("href", "/install");
    fireEvent.click(screen.getByRole("button", { name: "Agora não" }));
    expect(see()).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1 })).toHaveFocus();
    cleanup();
    render(<FirstPage />);
    expect(see()).not.toBeInTheDocument();
  });

  it("ninguém é convidado depois de abrir pelo ícone, nem de volta no navegador", () => {
    pretendAgent("androidChrome");
    vi.stubGlobal("matchMedia", () => ({ matches: true }));
    render(<FirstPage />);
    expect(see()).not.toBeInTheDocument();
    cleanup();
    vi.unstubAllGlobals();
    render(<FirstPage />);
    expect(see()).not.toBeInTheDocument();
  });

  it("aparece nos Ajustes do celular do idoso", () => {
    pretendAgent("androidChrome");
    renderWithCare(<DashboardPage />);
    expect(see()).toBeInTheDocument();
    cleanup();
    openFromIcon();
    renderWithCare(<DashboardPage />);
    expect(see()).not.toBeInTheDocument();
  });
});

describe("conectar no iPhone", () => {
  const PREVIEW = "POST /care/devices/pair/preview";
  const open = () =>
    render(
      <AccessibilityProvider>
        <PairPage />
      </AccessibilityProvider>,
    );

  beforeEach(() => window.history.replaceState(null, "", "/pair#ABCD2345"));
  afterEach(() => window.history.replaceState(null, "", "/"));

  it("avisa antes de usar o código e deixa continuar no navegador", async () => {
    pretendAgent("iphoneSafari");
    const calls = mockApi({ [PREVIEW]: { personName: "Lúcia" } });
    open();
    expect(heading("Instale o SeniorEase antes de conectar")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Instalar primeiro" })).toHaveAttribute("href", "/install");
    expect(calls).toEqual([]);
    fireEvent.click(screen.getByRole("button", { name: "Continuar no navegador" }));
    expect(await screen.findByRole("heading", { name: "Este celular é de Lúcia?" })).toBeInTheDocument();
    expect(calls).toEqual([{ route: PREVIEW, body: { code: "ABCD2345" } }]);
    cleanup();
    open();
    expect(heading("Instale o SeniorEase antes de conectar")).not.toBeInTheDocument();
  });

  it.each([
    ["no Android", () => pretendAgent("androidChrome")],
    ["no iPhone aberto pelo ícone", () => (pretendAgent("iphoneSafari"), openFromIcon())],
  ])("não avisa %s", async (_, prepare) => {
    prepare();
    mockApi({ [PREVIEW]: { personName: "Lúcia" } });
    open();
    await waitFor(() => expect(heading("Este celular é de Lúcia?")).toBeInTheDocument());
  });
});
