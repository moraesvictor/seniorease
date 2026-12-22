import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { startSession } from "@/modules/care/session";
import { makeDay, makeDose, mockApi, plants, renderWithCare } from "@/modules/care/testing";
import TodayPage from "./page";

const DAY = "GET /care/people/lucia/day";
const TASKS = "GET /tasks";
const CONFIRM = "POST /care/people/lucia/doses/confirm";
const UNDO = "POST /care/people/lucia/doses/undo";
const mine = { userId: "lucia", name: "Lúcia Souza", at: "2026-12-22T11:05:00.000Z" };
const hers = { userId: "ana", name: "Ana Souza", at: "2026-12-22T11:02:00.000Z" };
const later = makeDose({
  medicationId: "colesterol",
  name: "Colesterol",
  time: "20:00",
  status: "later",
  scheduledFor: "2026-12-22T23:00:00.000Z",
});

describe("TodayPage", () => {
  beforeEach(() => startSession("token", "device"));

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    window.localStorage.clear();
  });

  it("confirma a dose de agora, mostra o sucesso e desfaz", async () => {
    const calls = mockApi({
      [DAY]: makeDay([makeDose(), later]),
      [TASKS]: [],
      [CONFIRM]: makeDay([makeDose({ status: "confirmed", confirmedBy: mine }), later]),
      [UNDO]: makeDay([makeDose(), later]),
    });
    renderWithCare(<TodayPage />);

    fireEvent.click(await screen.findByRole("button", { name: "Já tomei" }));
    const success = await screen.findByRole("heading", { name: "Tudo certo!" });
    await waitFor(() => expect(success).toHaveFocus());
    expect(screen.getByText("Você confirmou às 8h05.")).toBeInTheDocument();
    expect(calls.find((call) => call.route === CONFIRM)?.body).toEqual({
      medicationId: "pressao",
      scheduledFor: "2026-12-22T11:00:00.000Z",
    });

    fireEvent.click(screen.getByRole("button", { name: "Desfazer" }));
    expect(await screen.findByRole("button", { name: "Já tomei" })).toBeInTheDocument();
    expect(calls.some((call) => call.route === UNDO)).toBe(true);
  });

  it("mostra quem confirmou antes e deixa desfazer", async () => {
    mockApi({
      [DAY]: makeDay([makeDose()]),
      [TASKS]: [],
      [CONFIRM]: makeDay([makeDose({ status: "confirmed", confirmedBy: hers })]),
    });
    renderWithCare(<TodayPage />);

    fireEvent.click(await screen.findByRole("button", { name: "Já tomei" }));
    expect(await screen.findByRole("heading", { name: "Já estava confirmado" })).toBeInTheDocument();
    expect(screen.getByText("Ana Souza confirmou às 8h02.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Desfazer" })).toBeEnabled();
  });

  it("mostra a mais antiga sem confirmar e deixa as outras na lista", async () => {
    const vitamin = makeDose({
      medicationId: "vitamina",
      name: "Vitamina",
      time: "09:00",
      status: "unconfirmed",
      scheduledFor: "2026-12-22T12:00:00.000Z",
    });
    mockApi({ [DAY]: makeDay([vitamin, makeDose({ status: "unconfirmed" })]), [TASKS]: [] });
    renderWithCare(<TodayPage />);

    expect(await screen.findByRole("heading", { name: "Remédio da pressão" })).toBeInTheDocument();
    expect(screen.getByText("Era às 8h. Não confirmado.")).toBeInTheDocument();
    const waiting = screen.getByRole("region", { name: "Falta confirmar também" });
    expect(within(waiting).getByText("Vitamina")).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "Já tomei" })).toHaveLength(1);
  });

  it("mantém a dose na tela quando a confirmação falha", async () => {
    mockApi({ [DAY]: makeDay([makeDose()]), [TASKS]: [], [CONFIRM]: new Response("{}", { status: 500 }) });
    renderWithCare(<TodayPage />);

    fireEvent.click(await screen.findByRole("button", { name: "Já tomei" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Não foi possível confirmar agora");
    expect(screen.getByRole("button", { name: "Já tomei" })).toBeEnabled();
  });

  it("avisa a rede quando a pessoa pede mais tempo e mantém Já tomei", async () => {
    const snooze = { count: 1, lastAt: "2026-12-22T11:05:00.000Z", until: "2026-12-22T11:15:00.000Z" };
    const calls = mockApi({
      [DAY]: makeDay([makeDose()]),
      [TASKS]: [],
      "POST /care/people/lucia/doses/snooze": makeDay([makeDose({ snooze })]),
    });
    renderWithCare(<TodayPage />);

    fireEvent.click(await screen.findByRole("button", { name: "Lembrar daqui a pouco" }));
    const message = await screen.findByText(/Tudo bem\. Sua rede de apoio vai ver que você pediu mais tempo\./);
    expect(message).toHaveAttribute("role", "status");
    expect(message).toHaveTextContent("às 8h05");
    expect(screen.getByRole("heading", { name: "Remédio da pressão" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Já tomei" })).toBeEnabled();
    expect(calls.find((call) => call.route.endsWith("/doses/snooze"))?.body).toEqual({
      medicationId: "pressao",
      scheduledFor: "2026-12-22T11:00:00.000Z",
    });
  });

  it("recarrega o dia quando alguém confirmou antes do pedido de mais tempo", async () => {
    const routes: Record<string, unknown> = {
      [DAY]: makeDay([makeDose()]),
      [TASKS]: [],
      "POST /care/people/lucia/doses/snooze": new Response("{}", { status: 409 }),
    };
    mockApi(routes);
    renderWithCare(<TodayPage />);
    const snooze = await screen.findByRole("button", { name: "Lembrar daqui a pouco" });
    routes[DAY] = makeDay([makeDose({ status: "confirmed", confirmedBy: hers })]);
    fireEvent.click(snooze);
    expect(await screen.findByRole("heading", { name: "Já estava confirmado" })).toBeInTheDocument();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("explica quando o pedido de mais tempo falha", async () => {
    mockApi({
      [DAY]: makeDay([makeDose()]),
      [TASKS]: [],
      "POST /care/people/lucia/doses/snooze": new Response("{}", { status: 500 }),
    });
    renderWithCare(<TodayPage />);
    fireEvent.click(await screen.findByRole("button", { name: "Lembrar daqui a pouco" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Não foi possível avisar a sua rede agora");
    expect(screen.queryByText(/pediu mais tempo/)).toBeNull();
  });

  it("confere o vínculo quando a API recusa o celular", async () => {
    mockApi({ [DAY]: makeDay([makeDose()]), [TASKS]: [], [CONFIRM]: new Response("{}", { status: 401 }) });
    const care = renderWithCare(<TodayPage />);
    fireEvent.click(await screen.findByRole("button", { name: "Já tomei" }));
    await waitFor(() => expect(care.refresh).toHaveBeenCalled());
  });

  it("conclui a etapa e não oferece nada para gerenciar", async () => {
    const calls = mockApi({
      [DAY]: makeDay([]),
      [TASKS]: [plants],
      "PATCH /tasks/t1/steps/s1/complete": {
        ...plants,
        completedAt: "2026-12-22T12:00:00.000Z",
        steps: [{ ...plants.steps[0], completedAt: "2026-12-22T12:00:00.000Z" }],
      },
    });
    renderWithCare(<TodayPage />);

    fireEvent.click(await screen.findByRole("button", { name: "Concluir esta etapa" }));
    expect(await screen.findByText("Nenhuma atividade para fazer hoje.")).toBeInTheDocument();
    expect(calls.some((call) => call.route.startsWith("PATCH"))).toBe(true);
    expect(screen.queryByRole("link")).toBeNull();
  });

  it("deixa de fora a atividade de outro dia", async () => {
    mockApi({ [DAY]: makeDay([]), [TASKS]: [{ ...plants, reminderAt: "2026-12-24T12:00:00.000Z" }] });
    renderWithCare(<TodayPage />);
    expect(await screen.findByText("Nenhuma atividade para fazer hoje.")).toBeInTheDocument();
  });
});
