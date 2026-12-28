import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { apiFetch } from "@/lib/api-client";
import { AppUpdates } from "./app-updates";
import { canReloadAlone, reload } from "./reload";
import { apiAnswers, publishedVersion } from "./version";

const navigation = vi.hoisted(() => ({ path: "/family" }));
vi.mock("next/navigation", () => ({ usePathname: () => navigation.path }));
vi.mock("./version", () => ({ APP_VERSION: "a", apiAnswers: vi.fn(), publishedVersion: vi.fn() }));
vi.mock("./reload", () => ({ canReloadAlone: vi.fn(), reload: vi.fn() }));

const MINUTE = 60_000;

const pass = (milliseconds: number) => act(() => vi.advanceTimersByTimeAsync(milliseconds));
const comeBack = () =>
  act(async () => {
    document.dispatchEvent(new Event("visibilitychange"));
    await vi.advanceTimersByTimeAsync(0);
  });

function show(content: React.ReactNode = <p>Hoje</p>) {
  const screenWith = (shown: React.ReactNode) => (
    <>
      <main>{shown}</main>
      <AppUpdates />
    </>
  );
  const { rerender } = render(screenWith(content));
  return { redraw: (next: React.ReactNode) => rerender(screenWith(next)) };
}

const typeName = () => fireEvent.input(screen.getByLabelText("Nome"), { target: { value: "Losartana" } });
const form = (
  <form>
    <input aria-label="Nome" />
  </form>
);

function ChooseTime() {
  const [isChosen, setIsChosen] = useState(false);
  return (
    <form>
      <button type="button" aria-pressed={isChosen} onClick={() => setIsChosen(!isChosen)}>
        8h
      </button>
    </form>
  );
}

describe("atualização automática", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    navigation.path = "/family";
    vi.mocked(canReloadAlone).mockReturnValue(true);
    vi.mocked(publishedVersion).mockResolvedValue("b");
    vi.mocked(apiAnswers).mockResolvedValue(true);
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it("passa para a versão nova na volta do segundo plano", async () => {
    show();
    await comeBack();
    expect(reload).toHaveBeenCalledTimes(1);
    expect(screen.queryByText(/versão nova/)).toBeNull();
  });

  it.each([
    ["a versão é a mesma", "a"],
    ["o servidor não respondeu", null],
  ])("não faz nada quando %s", async (_name, version) => {
    vi.mocked(publishedVersion).mockResolvedValue(version);
    show();
    await comeBack();
    expect(reload).not.toHaveBeenCalled();
    expect(screen.queryByText(/versão nova/)).toBeNull();
  });

  it("confere de hora em hora com a tela aberta e parada", async () => {
    show();
    await pass(59 * MINUTE);
    expect(publishedVersion).not.toHaveBeenCalled();
    await pass(MINUTE);
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it("confere na troca de tela", async () => {
    const { redraw } = show(form);
    typeName();
    await pass(2 * MINUTE);
    navigation.path = "/family/network";
    redraw(<p>Rede</p>);
    await pass(0);
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it("espera a pessoa parar de tocar na tela", async () => {
    show();
    vi.mocked(publishedVersion).mockImplementation(
      () => new Promise((resolve) => setTimeout(() => resolve("b"), 5_000)),
    );
    await comeBack();
    fireEvent.pointerDown(screen.getByText("Hoje"));
    await pass(5_000);
    expect(reload).not.toHaveBeenCalled();
    expect(screen.getByText("Tem versão nova.")).toBeInTheDocument();
    await pass(2 * MINUTE);
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it("não perde um formulário com texto e explica se a pessoa tocar em Atualizar", async () => {
    show(form);
    typeName();
    await comeBack();
    await pass(3 * 60 * MINUTE);
    fireEvent.click(screen.getByRole("button", { name: "Atualizar" }));
    expect(screen.getByText(/Primeiro termine o que está fazendo/)).toBeInTheDocument();
    expect(reload).not.toHaveBeenCalled();
  });

  it("espera a API responder antes de recarregar sozinho", async () => {
    vi.mocked(apiAnswers).mockResolvedValue(false);
    show();
    await comeBack();
    await pass(3 * MINUTE);
    expect(reload).not.toHaveBeenCalled();
    expect(screen.queryByText(/versão nova/)).toBeNull();
    vi.mocked(apiAnswers).mockResolvedValue(true);
    await pass(MINUTE);
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it("não recarrega se a pessoa mexeu enquanto a API acordava", async () => {
    vi.mocked(apiAnswers).mockImplementation(() => new Promise((resolve) => setTimeout(() => resolve(true), 30_000)));
    show();
    await comeBack();
    fireEvent.click(screen.getByText("Hoje"));
    await pass(30_000);
    expect(reload).not.toHaveBeenCalled();
  });

  it.each([
    ["só tocou na tela", () => fireEvent.pointerDown(screen.getByLabelText("Nome"))],
    [
      "desfez o que escreveu",
      () => {
        typeName();
        fireEvent.input(screen.getByLabelText("Nome"), { target: { value: "" } });
      },
    ],
  ])("atualiza quando a pessoa %s", async (_name, touch) => {
    show(form);
    touch();
    await pass(1_000);
    await comeBack();
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it("horário escolhido por botão conta como trabalho, e desmarcar deixa de contar", async () => {
    show(<ChooseTime />);
    const option = screen.getByRole("button", { name: "8h" });
    fireEvent.click(option);
    await comeBack();
    expect(reload).not.toHaveBeenCalled();
    fireEvent.click(option);
    fireEvent.click(screen.getByRole("button", { name: "Atualizar" }));
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it("espera a mensagem de salvo sumir, mas obedece a quem toca em Atualizar", async () => {
    show(<p className="feedback-banner">Atividade criada.</p>);
    await comeBack();
    expect(reload).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Atualizar" }));
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it("conta como atividade o clique de leitor de tela, que não traz toque", async () => {
    show();
    vi.mocked(publishedVersion).mockImplementation(
      () => new Promise((resolve) => setTimeout(() => resolve("b"), 5_000)),
    );
    await comeBack();
    fireEvent.click(screen.getByText("Hoje"));
    await pass(5_000);
    expect(reload).not.toHaveBeenCalled();
  });

  it("no Hoje o aviso fica no fim da tela, sem cobrir nada", async () => {
    navigation.path = "/today";
    vi.mocked(canReloadAlone).mockReturnValue(false);
    show();
    await comeBack();
    expect(screen.getByRole("complementary", { name: "Versão nova" })).toHaveClass("se-update-end");
  });

  it.each([
    ["um código na tela", <p key="code" data-keep />],
    ["um botão trabalhando", <button key="busy" type="button" data-busy="true" />],
    ["uma pergunta aberta", <div key="dialog" role="alertdialog" />],
  ])("não interrompe %s", async (_name, content) => {
    show(content);
    await comeBack();
    expect(reload).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Atualizar" })).toBeInTheDocument();
  });

  it("não interrompe algo sendo salvo", async () => {
    let answer = (_response: Response) => {};
    vi.stubGlobal("fetch", () => new Promise<Response>((resolve) => (answer = resolve)));
    show();
    const saving = apiFetch("/doses/confirm", { method: "POST" });
    await comeBack();
    expect(reload).not.toHaveBeenCalled();
    answer(new Response(null, { status: 204 }));
    await saving;
    await comeBack();
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it("não recarrega em laço: depois de uma tentativa fica só o aviso", async () => {
    vi.mocked(canReloadAlone).mockReturnValue(false);
    show();
    for (let times = 0; times < 5; times += 1) await comeBack();
    await pass(10 * MINUTE);
    expect(reload).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Atualizar" }));
    expect(reload).toHaveBeenCalledTimes(1);
  });
});
