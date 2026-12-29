import { act, cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { startSession } from "@/modules/care/session";
import { ana, makeDay, makeDose, makeOverview, mockApi, plants, renderWithCare } from "@/modules/care/testing";
import TodayPage from "./page";

const DAY = "GET /care/people/lucia/day";
const TASKS = "GET /tasks";
const CONFIRM = "POST /care/people/lucia/doses/confirm";
const mine = { userId: "lucia", name: "Lúcia Souza", at: "2026-12-22T11:05:00.000Z" };
const hers = { userId: "ana", name: "Ana Souza", at: "2026-12-22T11:02:00.000Z" };
const later = makeDose({
  medicationId: "colesterol",
  name: "Colesterol",
  time: "20:00",
  status: "later",
  scheduledFor: "2026-12-22T23:00:00.000Z",
});

const vitamin = makeDose({
  medicationId: "vitamina",
  name: "Vitamina",
  time: "10:00",
  scheduledFor: "2026-12-22T13:00:00.000Z",
});

async function ready(name: string) {
  const button = await screen.findByRole("button", { name });
  await waitFor(() => expect(button).toHaveAttribute("aria-disabled", "false"), { timeout: 2_000 });
  return button;
}

describe("TodayPage", () => {
  beforeEach(() => startSession("token", "device"));

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.unstubAllGlobals();
    window.localStorage.clear();
  });

  it("libera Já tomei 10 minutos antes, sem oferecer mais tempo", async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-22T22:49:00Z") });
    const calls = mockApi({
      [DAY]: makeDay([later]),
      [TASKS]: [],
      [CONFIRM]: makeDay([{ ...later, status: "confirmed", confirmedBy: mine }]),
    });
    renderWithCare(<TodayPage />);
    expect(await screen.findByText("O próximo é às 20h. Você pode confirmar 10 minutos antes.")).toBeInTheDocument();
    expect(screen.queryByRole("button")).toBeNull();
    cleanup();

    vi.setSystemTime(new Date("2026-12-22T22:50:00Z"));
    renderWithCare(<TodayPage />);
    expect(await screen.findByText("Daqui a pouco, às 20h")).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Depois" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Lembrar daqui a pouco" })).toBeNull();
    fireEvent.click(await ready("Já tomei"));
    expect(await screen.findByRole("heading", { name: "Tudo certo!" })).toBeInTheDocument();
    expect(calls.find((call) => call.route === CONFIRM)?.body).toMatchObject({ medicationId: "colesterol" });
  });

  it("confirma a dose de agora e mostra o sucesso, sem oferecer desfazer", async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-22T11:05:00Z") });
    const calls = mockApi({
      [DAY]: makeDay([makeDose(), later]),
      [TASKS]: [],
      [CONFIRM]: makeDay([makeDose({ status: "confirmed", confirmedBy: mine }), later]),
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
    expect(screen.getByText("Se tocou sem querer, avise Ana.")).toBeInTheDocument();
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("diz para avisar só quem é responsável, com um ou vários nomes", async () => {
    const member = (name: string, role: "responsible" | "supporter") => ({ ...ana, id: name, userId: name, name, role });
    const network = [ana, member("Bia Lima", "supporter"), member("Caio Souza", "responsible"), member("Davi Souza", "responsible")];
    mockApi({
      [DAY]: makeDay([makeDose()]),
      [TASKS]: [],
      [CONFIRM]: makeDay([makeDose({ status: "confirmed", confirmedBy: mine })]),
    });
    renderWithCare(<TodayPage />, { overview: makeOverview({ network }) });
    fireEvent.click(await screen.findByRole("button", { name: "Já tomei" }));
    expect(await screen.findByText("Se tocou sem querer, avise Ana, Caio ou Davi.")).toBeInTheDocument();
    expect(screen.getByText("Ana, Bia, Caio e Davi podem ver.")).toBeInTheDocument();
  });

  it("ignora o toque logo depois de passar para o próximo remédio", async () => {
    const calls = mockApi({
      [DAY]: makeDay([makeDose(), vitamin]),
      [TASKS]: [],
      [CONFIRM]: makeDay([makeDose({ status: "confirmed", confirmedBy: mine }), vitamin]),
    });
    renderWithCare(<TodayPage />);
    fireEvent.click(await screen.findByRole("button", { name: "Já tomei o das 8h" }));
    fireEvent.click(await screen.findByRole("button", { name: "Ver o próximo remédio" }));
    expect(screen.getByRole("heading", { name: "Tudo certo!" })).toBeInTheDocument();
    fireEvent.click(await ready("Ver o próximo remédio"));
    fireEvent.click(screen.getByRole("button", { name: "Já tomei" }));
    expect(calls.filter((call) => call.route === CONFIRM)).toHaveLength(1);
    fireEvent.click(await ready("Já tomei"));
    await waitFor(() => expect(calls.filter((call) => call.route === CONFIRM)).toHaveLength(2));
  });

  it("mostra quem confirmou antes, sem oferecer desfazer", async () => {
    mockApi({
      [DAY]: makeDay([makeDose()]),
      [TASKS]: [],
      [CONFIRM]: makeDay([makeDose({ status: "confirmed", confirmedBy: hers })]),
    });
    renderWithCare(<TodayPage />);

    fireEvent.click(await screen.findByRole("button", { name: "Já tomei" }));
    expect(await screen.findByRole("heading", { name: "Já estava confirmado" })).toBeInTheDocument();
    expect(screen.getByText("Ana Souza confirmou às 8h02.")).toBeInTheDocument();
    expect(screen.queryByText(/sem querer/)).toBeNull();
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("mostra a mais antiga primeiro e dá um botão com a hora para cada uma", async () => {
    const calls = mockApi({
      [DAY]: makeDay([vitamin, makeDose({ status: "unconfirmed" })]),
      [TASKS]: [],
      [CONFIRM]: makeDay([{ ...vitamin, status: "confirmed", confirmedBy: mine }, makeDose({ status: "unconfirmed" })]),
    });
    renderWithCare(<TodayPage />);

    const main = await screen.findByRole("region", { name: "Remédio da pressão" });
    expect(within(main).getByText("Era às 8h. Não confirmado.")).toBeInTheDocument();
    expect(within(main).getByRole("button", { name: "Já tomei o das 8h" })).toHaveAccessibleDescription("Remédio da pressão");
    const waiting = screen.getByRole("region", { name: "Falta confirmar também" });
    fireEvent.click(within(waiting).getByRole("button", { name: "Já tomei o das 10h" }));
    expect(await screen.findByRole("heading", { name: "Tudo certo!" })).toBeInTheDocument();
    expect(calls.find((call) => call.route === CONFIRM)?.body).toMatchObject({ medicationId: "vitamina" });
    expect(screen.getByRole("button", { name: "Já tomei o das 8h" })).toBeInTheDocument();
  });

  it("escreve o nome no botão quando dois remédios têm a mesma hora", async () => {
    mockApi({ [DAY]: makeDay([makeDose(), makeDose({ medicationId: "b", name: "Metformina" })]), [TASKS]: [] });
    renderWithCare(<TodayPage />);
    expect(await screen.findByRole("button", { name: "Já tomei Remédio da pressão das 8h" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Já tomei Metformina das 8h" })).toBeInTheDocument();
  });

  it("mantém a dose de ontem à noite, marcada como de ontem", async () => {
    const night = makeDose({
      time: "23:50",
      status: "unconfirmed",
      scheduledFor: "2026-12-22T02:50:00.000Z",
    });
    const taken = { ...night, medicationId: "b", name: "Metformina", status: "confirmed" as const, confirmedBy: mine };
    mockApi({ [DAY]: makeDay([vitamin], [night, taken]), [TASKS]: [] });
    renderWithCare(<TodayPage />);
    expect(await screen.findByText("Ontem, 23h50. Não confirmado.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Já tomei o de ontem, 23h50" })).toBeInTheDocument();
    const confirmed = screen.getByRole("region", { name: "Já confirmados" });
    expect(within(confirmed).getByText("Ontem, 23h50")).toBeInTheDocument();
    expect(within(confirmed).getByText("Metformina")).toBeInTheDocument();
    expect(within(confirmed).queryByRole("button")).toBeNull();
    expect(within(confirmed).getAllByText("Se tocou sem querer, avise Ana.")).toHaveLength(1);
  });

  it("em Já confirmados, só diz quem avisar se a própria pessoa confirmou e alguém é responsável", async () => {
    const show = async (confirmedBy: typeof mine, network = [ana]) => {
      mockApi({ [DAY]: makeDay([makeDose({ status: "confirmed", confirmedBy })]), [TASKS]: [] });
      renderWithCare(<TodayPage />, { overview: makeOverview({ network }) });
      await screen.findByRole("heading", { name: "Já confirmados" });
      const shown = screen.queryAllByText(/sem querer/).length;
      cleanup();
      return shown;
    };
    expect(await show(mine)).toBe(1);
    expect(await show(hers)).toBe(0);
    expect(await show(mine, [{ ...ana, role: "supporter" }])).toBe(0);
  });

  it("não repete quem avisar quando Tudo certo já diz", async () => {
    const taken = { ...vitamin, status: "confirmed" as const, confirmedBy: mine };
    mockApi({
      [DAY]: makeDay([makeDose(), taken]),
      [TASKS]: [],
      [CONFIRM]: makeDay([makeDose({ status: "confirmed", confirmedBy: mine }), taken]),
    });
    renderWithCare(<TodayPage />);
    expect(await screen.findAllByText(/sem querer/)).toHaveLength(1);
    fireEvent.click(await screen.findByRole("button", { name: "Já tomei" }));
    expect(await screen.findByRole("heading", { name: "Tudo certo!" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Já confirmados" })).toBeInTheDocument();
    expect(screen.getAllByText(/sem querer/)).toHaveLength(1);
  });

  it("ignora o toque quando a lista acabou de mudar", async () => {
    const routes: Record<string, unknown> = { [DAY]: makeDay([makeDose(), vitamin]), [TASKS]: [] };
    const calls = mockApi(routes);
    renderWithCare(<TodayPage />);
    const before = await screen.findByRole("button", { name: "Já tomei o das 8h" });
    routes[DAY] = makeDay([makeDose({ status: "confirmed", confirmedBy: hers }), vitamin]);
    fireEvent(window, new Event("online"));

    const after = await screen.findByRole("button", { name: "Já tomei" });
    expect(before).not.toBeInTheDocument();
    fireEvent.click(after);
    expect(calls.some((call) => call.route === CONFIRM)).toBe(false);
    fireEvent.click(await ready("Já tomei"));
    await waitFor(() => expect(calls.some((call) => call.route === CONFIRM)).toBe(true));
  });

  it("mostra como confirmada a dose que chegou ao servidor sem resposta", async () => {
    const routes: Record<string, unknown> = {
      [DAY]: makeDay([makeDose()]),
      [TASKS]: [],
      [CONFIRM]: () => {
        routes[DAY] = makeDay([makeDose({ status: "confirmed", confirmedBy: mine })]);
        throw new TypeError("fetch");
      },
    };
    mockApi(routes);
    renderWithCare(<TodayPage />);
    fireEvent.click(await screen.findByRole("button", { name: "Já tomei" }));
    expect(await screen.findByRole("heading", { name: "Tudo certo!" })).toBeInTheDocument();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("mantém a dose na tela quando a confirmação falha", async () => {
    mockApi({ [DAY]: makeDay([makeDose()]), [TASKS]: [], [CONFIRM]: new Response("{}", { status: 500 }) });
    renderWithCare(<TodayPage />);

    fireEvent.click(await screen.findByRole("button", { name: "Já tomei" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Não foi possível confirmar agora");
    expect(await ready("Já tomei")).toBeEnabled();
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

  it("esconde o botão enquanto o pedido vale e devolve quando vence", async () => {
    const at = (milliseconds: number) => new Date(Date.now() + milliseconds).toISOString();
    const snooze = { count: 1, lastAt: at(-598_500), until: at(1_500) };
    mockApi({ [DAY]: makeDay([makeDose({ snooze })]), [TASKS]: [] });
    renderWithCare(<TodayPage />);
    expect(await screen.findByText(/^Se precisar de mais tempo, o botão volta às/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Lembrar daqui a pouco" })).toBeNull();
    expect(screen.getByRole("button", { name: "Já tomei" })).toBeEnabled();
    const button = await screen.findByRole("button", { name: "Lembrar daqui a pouco" }, { timeout: 3_000 });
    expect(button).toHaveAttribute("aria-disabled", "true");
    expect(screen.queryByText(/o botão volta/)).toBeNull();
    expect(screen.getByText(/pediu mais tempo/)).toBeInTheDocument();
  });

  it("devolve o botão mesmo quando o aviso de tempo chega um pouco antes da hora", async () => {
    vi.useFakeTimers();
    const now = Date.now();
    const at = (milliseconds: number) => new Date(now + milliseconds).toISOString();
    mockApi({ [DAY]: makeDay([makeDose({ snooze: { count: 1, lastAt: at(-598_500), until: at(1_500) } })]), [TASKS]: [] });
    renderWithCare(<TodayPage />);
    await act(() => vi.advanceTimersByTimeAsync(0));
    expect(screen.getByText(/o botão volta às/)).toBeInTheDocument();
    vi.setSystemTime(now - 5);
    await act(() => vi.advanceTimersByTimeAsync(1_500));
    expect(screen.getByRole("button", { name: "Lembrar daqui a pouco" })).toBeInTheDocument();
  });

  it("não some com o botão quando o relógio do celular está muito atrasado", async () => {
    const at = (minutes: number) => new Date(Date.now() + minutes * 60_000).toISOString();
    mockApi({ [DAY]: makeDay([makeDose({ snooze: { count: 1, lastAt: at(60), until: at(70) } })]), [TASKS]: [] });
    renderWithCare(<TodayPage />);
    expect(await screen.findByRole("button", { name: "Lembrar daqui a pouco" })).toBeInTheDocument();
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

  it("mostra a hora das atividades, em ordem, com as sem hora por último", async () => {
    const at = (id: string, title: string, reminderAt: string | null) => ({ ...plants, id, title, reminderAt });
    mockApi({
      [DAY]: makeDay([]),
      [TASKS]: [
        plants,
        at("t2", "Consulta", "2026-12-22T17:00:00.000Z"),
        at("t3", "Caminhar", "2026-12-22T11:15:00.000Z"),
        at("t4", "Ligar", "2026-12-22T02:30:00.000Z"),
        at("t5", "Exame", "2026-12-20T12:00:00.000Z"),
      ],
    });
    renderWithCare(<TodayPage />);
    const activities = within(await screen.findByRole("region", { name: "Atividades de hoje" }));
    const cards = activities.getAllByRole("listitem").map((card) => card.textContent!.split("Etapa")[0]);
    expect(cards).toEqual(["Domingo, 20 de dezembro, 9hExame", "Ontem, 23h30Ligar", "8h15Caminhar", "14hConsulta", "Regar as plantas"]);
  });

  it("ignora o toque logo depois de a etapa mudar", async () => {
    const [first] = plants.steps;
    const steps = [first, { ...first, id: "s2", order: 1, instruction: "Regar" }, { ...first, id: "s3", order: 2 }];
    const calls = mockApi({
      [DAY]: makeDay([]),
      [TASKS]: [{ ...plants, steps }],
      "PATCH /tasks/t1/steps/s1/complete": {
        ...plants,
        steps: [{ ...first, completedAt: "2026-12-22T12:00:00.000Z" }, ...steps.slice(1)],
      },
    });
    const patches = () => calls.filter((call) => call.route.startsWith("PATCH")).map((call) => call.route);
    renderWithCare(<TodayPage />);
    fireEvent.click(await screen.findByRole("button", { name: "Concluir esta etapa" }));
    expect(await screen.findByText("Regar")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Concluir esta etapa" }));
    expect(patches()).toEqual(["PATCH /tasks/t1/steps/s1/complete"]);
    fireEvent.click(await ready("Concluir esta etapa"));
    await waitFor(() => expect(patches()).toHaveLength(2));
  });

  it("ignora o toque no remédio logo depois de o aviso da atividade empurrar a tela", async () => {
    const [step] = plants.steps;
    const calls = mockApi({
      [DAY]: makeDay([makeDose(), vitamin]),
      [TASKS]: [plants],
      "PATCH /tasks/t1/steps/s1/complete": {
        ...plants,
        steps: [{ ...step, completedAt: "2026-12-22T12:00:00.000Z" }],
        status: "completed",
      },
      [CONFIRM]: makeDay([makeDose({ status: "confirmed", confirmedBy: mine }), vitamin]),
    });
    const confirmed = () => calls.filter((call) => call.route === CONFIRM);
    renderWithCare(<TodayPage />);
    fireEvent.click(await screen.findByRole("button", { name: "Concluir esta etapa" }));
    await waitFor(() => expect(document.querySelector(".feedback-banner")).not.toBeNull());
    fireEvent.click(screen.getByRole("button", { name: "Já tomei o das 8h" }));
    expect(confirmed()).toHaveLength(0);
    fireEvent.click(await ready("Já tomei o das 8h"));
    await waitFor(() => expect(confirmed()).toHaveLength(1));
  });

  it("deixa de fora a atividade de outro dia", async () => {
    mockApi({ [DAY]: makeDay([]), [TASKS]: [{ ...plants, reminderAt: "2026-12-24T12:00:00.000Z" }] });
    renderWithCare(<TodayPage />);
    expect(await screen.findByText("Nenhuma atividade para fazer hoje.")).toBeInTheDocument();
  });
});
