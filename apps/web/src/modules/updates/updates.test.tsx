import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { apiFetch } from "@/lib/api-client";
import { AppUpdates } from "./app-updates";
import { canReloadAlone, reload } from "./reload";
import { publishedVersion } from "./version";

const navigation = vi.hoisted(() => ({ path: "/family" }));
vi.mock("next/navigation", () => ({ usePathname: () => navigation.path }));
vi.mock("./version", () => ({ APP_VERSION: "a", publishedVersion: vi.fn() }));
vi.mock("./reload", () => ({ canReloadAlone: vi.fn(), reload: vi.fn() }));

const MINUTE = 60_000;

const pass = (milliseconds: number) => act(() => vi.advanceTimersByTimeAsync(milliseconds));
const comeBack = () =>
  act(async () => {
    document.dispatchEvent(new Event("visibilitychange"));
    await vi.advanceTimersByTimeAsync(0);
  });

function show(content: React.ReactNode = <p>Hoje</p>) {
  const screenWith = () => (
    <>
      <main>{content}</main>
      <AppUpdates />
    </>
  );
  const { rerender } = render(screenWith());
  return { redraw: () => rerender(screenWith()) };
}

const typeName = () => fireEvent.input(screen.getByLabelText("Nome"), { target: { value: "Losartana" } });
const form = (
  <form>
    <input aria-label="Nome" />
  </form>
);

describe("atualização automática", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    navigation.path = "/family";
    vi.mocked(canReloadAlone).mockReturnValue(true);
    vi.mocked(publishedVersion).mockResolvedValue("b");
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
    redraw();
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
