import {
  DEFAULT_ACCESSIBILITY_SETTINGS,
  type CareDay,
  type CareEvent,
  type CareMember,
  type CareOverview,
  type Dose,
  type Medication,
  type PairedDevice,
} from "@seniorease/domain";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AccessibilityContext } from "@/accessibility/accessibility-provider";
import ActivitiesPage from "@/app/(app)/family/activities/page";
import DeletePersonPage from "@/app/(app)/family/delete-person/page";
import DevicePage from "@/app/(app)/family/device/page";
import HistoryPage from "@/app/(app)/family/history/page";
import JoinPage from "@/app/(app)/family/join/page";
import MedicationsPage from "@/app/(app)/family/medications/page";
import NetworkPage from "@/app/(app)/family/network/page";
import NewPersonPage from "@/app/(app)/family/new-person/page";
import DaysPage from "@/app/(app)/family/days/page";
import PersonPage from "@/app/(app)/family/person/page";
import TimeZonePage from "@/app/(app)/family/time-zone/page";
import FamilyPage from "@/app/(app)/family/page";
import { ApiError } from "@/lib/api-client";
import { careClient } from "../care-client";
import { FamilyProvider } from "./family-context";
import { FamilyShell } from "./family-shell";

const navigation = vi.hoisted(() => ({ pathname: "/family", replace: vi.fn(), push: vi.fn() }));
const requests = vi.hoisted(() => ({ confirm: vi.fn(), undo: vi.fn(), claim: vi.fn() }));

vi.mock("next/navigation", () => ({
  usePathname: () => navigation.pathname,
  useRouter: () => navigation,
}));

vi.mock("../care-client", () => ({
  careClient: {
    overview: vi.fn(),
    createPerson: vi.fn(),
    changeTimeZone: vi.fn(),
    deletePerson: vi.fn(),
    createPairingCode: vi.fn(),
    devices: vi.fn(),
    removeDevice: vi.fn(),
    createInvite: vi.fn(),
    previewInvite: vi.fn(),
    acceptInvite: vi.fn(),
    network: vi.fn(),
    reorderNetwork: vi.fn(),
    updateMember: vi.fn(),
    removeMember: vi.fn(),
    medications: vi.fn(),
    createMedication: vi.fn(),
    updateMedication: vi.fn(),
    removeMedication: vi.fn(),
    day: vi.fn(),
    history: vi.fn(),
    confirmDose: requests.confirm,
    undoDose: requests.undo,
    claimDose: requests.claim,
    tasks: vi.fn(),
    createTask: vi.fn(),
    removeTask: vi.fn(),
  },
}));

const client = vi.mocked(careClient);

const lucia = { personId: "lucia", name: "Lúcia", relationship: "filha", role: "responsible" as const, timeZone: "America/Sao_Paulo" };
const jorge = { personId: "jorge", name: "Jorge", relationship: "sobrinha", role: "supporter" as const, timeZone: "America/Sao_Paulo" };
const overview: CareOverview = {
  personId: "ana",
  name: "Ana",
  access: "account",
  managed: false,
  network: [],
  caringFor: [lucia, jorge],
};
const caringForNobody = { ...overview, caringFor: [] };

const dose = (changes: Partial<Dose> = {}): Dose => ({
  medicationId: "pressao",
  scheduledFor: "2026-12-22T11:00:00.000Z",
  name: "Remédio da pressão",
  instructions: "1 comprimido",
  time: "08:00",
  timeZone: "America/Sao_Paulo",
  status: "unconfirmed",
  confirmedBy: null,
  claimedBy: null,
  snooze: null,
  ...changes,
});

const day = (date: string, doses: Dose[]): CareDay => ({ personId: "lucia", date, timeZone: "America/Sao_Paulo", doses });
const byPaulo = { userId: "paulo", name: "Paulo", at: "2026-12-22T11:20:00.000Z" };
const byAna = { userId: "ana", name: "Ana", at: "2026-12-22T11:25:00.000Z" };

const event = (id: string, changes: Partial<CareEvent> = {}): CareEvent => ({
  id,
  type: "dose_confirmed",
  at: "2026-12-22T11:20:00.000Z",
  actorName: "Ana",
  actorIsPerson: false,
  subject: "Remédio da pressão",
  timeZone: "America/Sao_Paulo",
  scheduledFor: "2026-12-22T11:00:00.000Z",
  doseTimeZone: "America/Sao_Paulo",
  ...changes,
});

const ana: CareMember = {
  id: "m1",
  userId: "ana",
  name: "Ana",
  relationship: "filha",
  role: "responsible",
  position: 0,
  delayMinutes: 15,
};
const paulo: CareMember = {
  id: "m2",
  userId: "paulo",
  name: "Paulo",
  relationship: "filho",
  role: "supporter",
  position: 1,
  delayMinutes: 30,
};

const pressao: Medication = {
  id: "pressao",
  personId: "lucia",
  name: "Remédio da pressão",
  instructions: "1 comprimido",
  times: ["20:00", "08:00"],
  weekdays: [0, 1, 2, 3, 4, 5, 6],
};

const phone: PairedDevice = {
  id: "d1",
  label: "Celular Android",
  pairedAt: "2026-12-20T12:00:00.000Z",
  lastSeenAt: null,
};

const code = { code: "K7MP4XQ9", expiresAt: "2026-12-24T12:00:00.000Z" };

function renderPage(page: ReactNode, pathname = "/family") {
  navigation.pathname = pathname;
  const accessibility = {
    settings: DEFAULT_ACCESSIBILITY_SETTINGS,
    updateSettings: vi.fn(),
    syncFromAccount: vi.fn(),
    isSaving: false,
  };
  return render(
    <AccessibilityContext.Provider value={accessibility}>
      <FamilyProvider>
        <FamilyShell>{page}</FamilyShell>
      </FamilyProvider>
    </AccessibilityContext.Provider>,
  );
}

const click = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));
const type = (label: string | RegExp, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const chosenPlace = () => screen.getByRole("group", { name: "Horário escolhido" });
const choosePlace = (text: string, name: RegExp) => {
  type("Em que cidade, estado ou país?", text);
  click(name);
};
const confirmDialog = (name: string) =>
  fireEvent.click(within(screen.getByRole("alertdialog")).getByRole("button", { name }));

beforeEach(() => {
  vi.resetAllMocks();
  window.localStorage.setItem("seniorease:token", "token");
  client.overview.mockResolvedValue(overview);
  client.day.mockImplementation(async (_personId, date) => day(date ?? "2026-12-22", date === "2026-12-21" ? [] : [dose()]));
  client.medications.mockResolvedValue([pressao]);
  client.network.mockResolvedValue([ana, paulo]);
  client.tasks.mockResolvedValue([]);
  client.devices.mockResolvedValue([]);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  window.localStorage.clear();
  window.history.replaceState(null, "", window.location.pathname);
});

describe("Hoje da família", () => {
  const unconfirmed = () => screen.findByRole("heading", { name: "8h, Remédio da pressão: não confirmado" });

  it("mostra a dose não confirmada, confirma no lugar da pessoa e desfaz", async () => {
    requests.confirm.mockResolvedValue(day("2026-12-22", [dose({ status: "confirmed", confirmedBy: byAna })]));
    renderPage(<FamilyPage />);

    expect(await unconfirmed()).toBeInTheDocument();
    expect(client.day).toHaveBeenCalledWith("lucia", "2026-12-21");
    expect(screen.queryByText(/ligar para|não tomou/i)).not.toBeInTheDocument();

    click(/^Já tomou/);

    expect(await screen.findByText("Confirmado por você, 8h25")).toBeInTheDocument();
    expect(requests.confirm).toHaveBeenCalledWith("lucia", {
      medicationId: "pressao",
      scheduledFor: "2026-12-22T11:00:00.000Z",
    });
    expect(screen.getByText("Nenhum remédio esperando confirmação agora.")).toBeInTheDocument();

    requests.undo.mockResolvedValue(day("2026-12-22", [dose()]));
    click(/^Desfazer/);
    expect(await unconfirmed()).toBeInTheDocument();
  });

  it("avisa quando outra pessoa já tinha confirmado", async () => {
    requests.confirm.mockResolvedValue(day("2026-12-22", [dose({ status: "confirmed", confirmedBy: byPaulo })]));
    renderPage(<FamilyPage />);
    await unconfirmed();
    click(/^Já tomou/);
    expect(await screen.findByText("Já estava confirmado por Paulo, 8h20.")).toBeInTheDocument();
  });

  it("apoio só desfaz a própria confirmação", async () => {
    window.localStorage.setItem("seniorease:family-person", "jorge");
    client.day.mockImplementation(async (_personId, date) =>
      day(date ?? "2026-12-22", [dose({ status: "confirmed", confirmedBy: date ? byAna : byPaulo })]),
    );
    renderPage(<FamilyPage />);
    expect(await screen.findByText("Confirmado por Paulo, 8h20")).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: /^Desfazer/ })).toHaveLength(1);
    expect(screen.getAllByText("Só quem é responsável pode desfazer a confirmação de outra pessoa.")).toHaveLength(1);
  });

  it("quem é responsável desfaz a confirmação de outra pessoa, de hoje e de ontem", async () => {
    client.day.mockImplementation(async (_personId, date) =>
      day(date ?? "2026-12-22", [dose({ status: "confirmed", confirmedBy: byPaulo })]),
    );
    renderPage(<FamilyPage />);
    expect(await screen.findAllByRole("button", { name: /^Desfazer/ })).toHaveLength(2);
    expect(screen.queryByText(/Só quem é responsável pode desfazer/)).not.toBeInTheDocument();
  });

  it("assumir a dose mostra quem vai ver e continua não confirmado", async () => {
    requests.claim.mockResolvedValue(day("2026-12-22", [dose({ claimedBy: byAna })]));
    renderPage(<FamilyPage />);
    await unconfirmed();
    click(/^Vou ver isso/);
    expect(await screen.findByText("Quem vai ver isso: você, 8h25")).toBeInTheDocument();
    expect(await unconfirmed()).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Vou ver isso/ })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^Já tomou/ })).toBeInTheDocument();
  });

  it("destaca primeiro quem pediu mais tempo, com hora e quantidade, sem tratar como confirmação", async () => {
    const snoozed = dose({
      medicationId: "colesterol",
      name: "Colesterol",
      time: "08:10",
      scheduledFor: "2026-12-22T11:10:00.000Z",
      status: "now",
      snooze: { count: 2, lastAt: "2026-12-22T11:15:00.000Z", until: "2026-12-22T11:25:00.000Z" },
    });
    client.day.mockImplementation(async (_personId, date) =>
      day(date ?? "2026-12-22", date ? [] : [dose({ snooze: { ...snoozed.snooze!, count: 1 } }), snoozed, dose({ medicationId: "x", name: "Vitamina", time: "07:00" })]),
    );
    renderPage(<FamilyPage />);
    const attention = within((await screen.findByRole("heading", { name: "Precisa de atenção" })).closest("section")!);
    expect(attention.getAllByRole("heading", { level: 3 }).map((heading) => heading.textContent)).toEqual([
      "8h, Remédio da pressão: não confirmado",
      "8h10, Colesterol: está na hora",
      "7h, Vitamina: não confirmado",
    ]);
    expect(attention.getByText("Pediu para lembrar daqui a pouco às 8h15")).toBeInTheDocument();
    expect(attention.getByText("Pediu para lembrar daqui a pouco às 8h15. Pediu 2 vezes")).toBeInTheDocument();
    expect(attention.getAllByRole("button", { name: /^Já tomou/ })).toHaveLength(3);
  });

  it("mantém a dose e explica quando a confirmação falha", async () => {
    requests.confirm.mockRejectedValue(new TypeError("fetch"));
    renderPage(<FamilyPage />);
    await unconfirmed();
    click(/^Já tomou/);
    expect(await screen.findByRole("alert")).toHaveTextContent("Não foi possível conectar");
    expect(await unconfirmed()).toBeInTheDocument();
  });

  it("atualiza ao voltar para a aba e a cada 60 segundos, só enquanto visível", async () => {
    vi.useFakeTimers();
    renderPage(<FamilyPage />);
    await act(() => vi.advanceTimersByTimeAsync(0));
    expect(client.day).toHaveBeenCalledTimes(2);

    fireEvent(window, new Event("focus"));
    await act(() => vi.advanceTimersByTimeAsync(0));
    expect(client.day).toHaveBeenCalledTimes(4);

    await act(() => vi.advanceTimersByTimeAsync(60_000));
    expect(client.day).toHaveBeenCalledTimes(6);

    const visibility = vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
    await act(() => vi.advanceTimersByTimeAsync(120_000));
    expect(client.day).toHaveBeenCalledTimes(6);
    visibility.mockRestore();
  });

  it("não acumula atualizações e mostra que Atualizar agora está trabalhando", async () => {
    vi.useFakeTimers();
    renderPage(<FamilyPage />);
    await act(() => vi.advanceTimersByTimeAsync(0));
    let answer: (value: CareDay) => void = () => undefined;
    client.day.mockClear();
    client.day.mockImplementationOnce(() => new Promise((resolve) => (answer = resolve)));
    await act(() => vi.advanceTimersByTimeAsync(70_000));
    fireEvent(window, new Event("focus"));
    click("Atualizar agora");
    expect(screen.getByRole("button", { name: "Atualizando..." })).toHaveAttribute("aria-disabled", "true");
    await act(() => vi.advanceTimersByTimeAsync(60_000));
    expect(client.day).toHaveBeenCalledTimes(1);
    await act(async () => answer(day("2026-12-22", [dose()])));
    expect(screen.getByRole("button", { name: "Atualizar agora" })).toBeInTheDocument();
  });

  it("mostra como confirmada a dose que chegou ao servidor sem resposta", async () => {
    requests.confirm.mockRejectedValue(new TypeError("fetch"));
    renderPage(<FamilyPage />);
    await unconfirmed();
    client.day.mockImplementation(async (_personId, date) =>
      day(date ?? "2026-12-22", [dose({ status: "confirmed", confirmedBy: byAna })]),
    );
    click(/^Já tomou/);
    expect(await screen.findByText("Confirmado: Remédio da pressão, 8h.")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("diz de ontem no nome dos botões de ontem", async () => {
    client.day.mockImplementation(async (_personId, date) =>
      day(date ?? "2026-12-22", [dose(date ? { scheduledFor: "2026-12-21T11:00:00.000Z" } : {})]),
    );
    renderPage(<FamilyPage />);
    expect(await screen.findByRole("button", { name: "Já tomou: Remédio da pressão, 8h" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Já tomou: Remédio da pressão, 8h de ontem" })).toBeInTheDocument();
  });

  it("não deixa uma atualização antiga apagar uma confirmação nova", async () => {
    renderPage(<FamilyPage />);
    await unconfirmed();

    let answer: (value: CareDay) => void = () => undefined;
    client.day.mockImplementationOnce(() => new Promise((resolve) => (answer = resolve)));
    fireEvent(window, new Event("focus"));
    requests.confirm.mockResolvedValue(day("2026-12-22", [dose({ status: "confirmed", confirmedBy: byAna })]));
    click(/^Já tomou/);
    await screen.findByText("Confirmado por você, 8h25");
    await act(async () => answer(day("2026-12-22", [dose()])));
    expect(screen.getByText("Confirmado por você, 8h25")).toBeInTheDocument();
  });

  it("troca de pessoa e lembra da escolha", async () => {
    const view = renderPage(<FamilyPage />);
    await screen.findByRole("heading", { level: 1, name: "Lúcia" });
    click("Jorge");
    expect(await screen.findByRole("heading", { level: 1, name: "Jorge" })).toBeInTheDocument();
    await waitFor(() => expect(client.day).toHaveBeenCalledWith("jorge"));

    view.unmount();
    renderPage(<MedicationsPage />, "/family/medications");
    expect(await screen.findByRole("heading", { level: 1, name: "Remédios de Jorge" })).toBeInTheDocument();
  });

  const notice = () => screen.queryByRole("heading", { name: "O celular de Lúcia ainda não está conectado" });

  it("avisa que falta conectar o celular e some quando ele é conectado", async () => {
    renderPage(<FamilyPage />);
    expect(await unconfirmed()).toBeInTheDocument();
    await waitFor(() => expect(notice()).toBeInTheDocument());
    expect(screen.getByRole("link", { name: "Conectar agora" })).toHaveAttribute("href", "/family/device");

    client.devices.mockRejectedValueOnce(new TypeError("fetch"));
    await act(async () => void fireEvent(window, new Event("focus")));
    expect(notice()).toBeInTheDocument();

    client.devices.mockResolvedValue([phone]);
    fireEvent(window, new Event("focus"));
    await waitFor(() => expect(notice()).not.toBeInTheDocument());
  });

  it("não avisa do celular enquanto a busca não termina nem quando ela falha", async () => {
    let fail: (cause: Error) => void = () => undefined;
    client.devices.mockImplementationOnce(() => new Promise((_resolve, reject) => (fail = reject)));
    renderPage(<FamilyPage />);
    expect(await unconfirmed()).toBeInTheDocument();
    expect(notice()).not.toBeInTheDocument();
    await act(async () => fail(new ApiError(500, "x")));
    expect(notice()).not.toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(await unconfirmed()).toBeInTheDocument();
  });

  it("quem é apoio não recebe o aviso do celular", async () => {
    window.localStorage.setItem("seniorease:family-person", "jorge");
    renderPage(<FamilyPage />);
    expect(await unconfirmed()).toBeInTheDocument();
    expect(client.devices).not.toHaveBeenCalled();
    expect(screen.queryByRole("link", { name: "Conectar agora" })).not.toBeInTheDocument();
  });

  it("oferece as duas formas de começar quando não cuida de ninguém", async () => {
    client.overview.mockResolvedValue(caringForNobody);
    renderPage(<FamilyPage />);
    expect(await screen.findByRole("link", { name: "Cadastrar uma pessoa" })).toHaveAttribute("href", "/family/new-person");
    expect(screen.getByRole("link", { name: "Entrar com um código" })).toHaveAttribute("href", "/family/join");
    expect(client.day).not.toHaveBeenCalled();
  });

  it("leva ao começo quem não cuida de ninguém, e o celular da pessoa ao dia dela", async () => {
    client.overview.mockResolvedValue(caringForNobody);
    const view = renderPage(<MedicationsPage />, "/family/medications");
    await waitFor(() => expect(navigation.replace).toHaveBeenCalledWith("/family"));
    view.unmount();
    client.overview.mockResolvedValue({ ...caringForNobody, access: "device" });
    renderPage(<FamilyPage />);
    await waitFor(() => expect(navigation.replace).toHaveBeenCalledWith("/today"));
    expect(client.medications).not.toHaveBeenCalled();
  });

  it("mostra erro com nova tentativa quando não carrega", async () => {
    client.overview.mockRejectedValueOnce(new ApiError(500, "Internal Server Error"));
    renderPage(<FamilyPage />);
    expect(await screen.findByRole("alert")).toHaveTextContent("O SeniorEase está com um problema agora");
    click("Tentar de novo");
    expect(await screen.findByRole("heading", { level: 1, name: "Lúcia" })).toBeInTheDocument();
  });
});

describe("Dias anteriores", () => {
  it("anda pelos dias, mostra o que não foi confirmado e para em hoje", async () => {
    client.day.mockImplementation(async (_personId, date) => day(date ?? "2026-12-22", date === "2026-12-20" ? [dose()] : []));
    renderPage(<DaysPage />, "/family/days");
    expect(await screen.findByRole("heading", { name: "Ontem, 21 de dezembro" })).toBeInTheDocument();
    expect(await screen.findByText("Nenhum remédio neste dia.")).toBeInTheDocument();
    click("Dia anterior");
    expect(screen.getByRole("heading", { name: "Domingo, 20 de dezembro" })).toBeInTheDocument();
    expect(await screen.findByText("Não confirmado")).toBeInTheDocument();
    expect(screen.getByText("Só dá para confirmar ou desfazer os remédios de hoje e de ontem.")).toBeInTheDocument();
    expect(screen.queryByText(/não tomou/i)).not.toBeInTheDocument();
    click("Dia seguinte");
    click("Dia seguinte");
    expect(screen.getByRole("heading", { name: "Hoje, 22 de dezembro" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Dia seguinte" })).not.toBeInTheDocument();
  });

  it("não mistura a resposta atrasada de um dia com outro", async () => {
    let answer: (value: CareDay) => void = () => undefined;
    client.day.mockImplementation((_personId, date) =>
      date === "2026-12-20" ? new Promise((resolve) => (answer = resolve)) : Promise.resolve(day(date ?? "2026-12-22", [])),
    );
    renderPage(<DaysPage />, "/family/days");
    await screen.findByText("Nenhum remédio neste dia.");
    click("Dia anterior");
    await act(async () => undefined);
    click("Dia anterior");
    expect(await screen.findByText("Nenhum remédio neste dia.")).toBeInTheDocument();
    await act(async () => answer(day("2026-12-20", [dose()])));
    expect(screen.queryByText("Remédio da pressão")).not.toBeInTheDocument();
  });
});

describe("Fuso da pessoa", () => {
  it("muda o horário do lugar e volta para os remédios", async () => {
    client.changeTimeZone.mockResolvedValue({ ...overview, caringFor: [{ ...lucia, timeZone: "America/Manaus" }] });
    renderPage(<TimeZonePage />, "/family/time-zone");
    const question = await screen.findByRole("group", { name: "Lúcia está no mesmo horário que você?" });
    expect(within(question).getByRole("button", { pressed: true })).toHaveTextContent("Sim, no mesmo");
    expect(screen.getByText("Hoje está assim: Horário de Brasília. É o mesmo horário que você.")).toBeInTheDocument();
    click("Mudar horário");
    expect(screen.getByRole("alert")).toHaveTextContent("Escolha um horário diferente");
    click("Não, em outro lugar");
    expect(screen.getByLabelText("Em que cidade, estado ou país?")).toHaveFocus();
    click("Mudar horário");
    expect(screen.getByRole("alert")).toHaveTextContent("Procure e escolha o lugar");
    type("Em que cidade, estado ou país?", "Nárnia");
    expect(screen.getByText(/Não achamos esse lugar/)).toBeInTheDocument();
    choosePlace("manaus", /^Manaus/);
    expect(chosenPlace()).toHaveTextContent(/^ManausHorário de ManausLá agora \d+h/);
    expect(chosenPlace()).toHaveFocus();
    expect(client.changeTimeZone).not.toHaveBeenCalled();
    click("Mudar horário");
    await waitFor(() => expect(navigation.push).toHaveBeenCalledWith("/family/medications"));
    expect(client.changeTimeZone).toHaveBeenCalledWith("lucia", "America/Manaus");
  });

  it("apoio vê o horário, mas não muda", async () => {
    window.localStorage.setItem("seniorease:family-person", "jorge");
    renderPage(<TimeZonePage />, "/family/time-zone");
    expect(await screen.findByText("Só quem é responsável pode mudar o horário.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Não, em outro lugar" })).not.toBeInTheDocument();
  });

  it("horário salvo fora da lista aparece, não é chamado de igual e pode ser mantido", async () => {
    client.overview.mockResolvedValue({ ...overview, caringFor: [{ ...lucia, timeZone: "Pacific/Fiji" }] });
    renderPage(<TimeZonePage />, "/family/time-zone");
    expect(await screen.findByText("Hoje está assim: Horário de Fiji.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Não, em outro lugar", pressed: true })).toBeInTheDocument();
    expect(chosenPlace()).toHaveTextContent("Horário de Fiji");
    click("Procurar outro lugar");
    click("Deixar como estava");
    expect(chosenPlace()).toHaveTextContent("Horário de Fiji");
    click("Mudar horário");
    expect(screen.getByRole("alert")).toHaveTextContent("Escolha um horário diferente");
  });
});

describe("Remédios da família", () => {
  const instructions = "Quanto tomar, como está na receita";

  it("confere antes de salvar, com vários horários e dias escolhidos", async () => {
    client.createMedication.mockImplementation(async (personId, input) => ({ ...input, id: "novo", personId }));
    renderPage(<MedicationsPage />, "/family/medications");
    fireEvent.click(await screen.findByRole("button", { name: "Adicionar remédio" }));

    click("Conferir e salvar");
    expect(screen.getByRole("alert")).toHaveTextContent("Escreva o nome do remédio.");

    type("Nome", " Colesterol ");
    type(instructions, "1 comprimido, com água");
    click("Conferir e salvar");
    expect(screen.getByRole("alert")).toHaveTextContent("Escolha pelo menos um horário.");
    expect(within(screen.getByRole("group", { name: "Horários" })).queryByRole("button", { pressed: true })).toBeNull();
    click("8h");
    click("Outro horário");
    type("Hora", "20");
    type("Minutos", "30");
    click("Conferir e salvar");
    expect(screen.getByRole("alert")).toHaveTextContent("Você escreveu 20h30, mas ainda não adicionou.");
    click("Adicionar 20h30");
    click("Escolher dias");
    click("Conferir e salvar");
    expect(screen.getByRole("alert")).toHaveTextContent("Escolha pelo menos um dia da semana.");
    click("Quarta");
    click("Segunda");
    click("Conferir e salvar");

    expect(screen.getByRole("heading", { name: "Confira antes de salvar" })).toHaveFocus();
    expect(screen.getByText("8h e 20h30")).toBeInTheDocument();
    expect(screen.getByText("Segunda e quarta")).toBeInTheDocument();
    expect(screen.getByText(/Começa no próximo horário/)).toBeInTheDocument();
    expect(client.createMedication).not.toHaveBeenCalled();

    click("Voltar e corrigir");
    expect(screen.getByRole("button", { name: "8h", pressed: true })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "20h30", pressed: true })).toBeInTheDocument();
    click("Conferir e salvar");
    click("Salvar remédio");
    expect(await screen.findByRole("heading", { name: "Colesterol" })).toBeInTheDocument();
    expect(client.createMedication).toHaveBeenCalledWith("lucia", {
      name: "Colesterol",
      instructions: "1 comprimido, com água",
      times: ["08:00", "20:30"],
      weekdays: [1, 3],
      attemptId: expect.any(String),
    });
  });

  it("repete a mesma tentativa e, se o formulário mudou, atualiza o que já foi salvo", async () => {
    client.createMedication
      .mockRejectedValueOnce(new TypeError("fetch"))
      .mockRejectedValueOnce(new ApiError(409, "x", { savedId: "salvo" }));
    client.updateMedication.mockImplementation(async (personId, id, input) => ({ ...input, id, personId }));
    renderPage(<MedicationsPage />, "/family/medications");
    fireEvent.click(await screen.findByRole("button", { name: "Adicionar remédio" }));
    type("Nome", "Colesterol");
    type(instructions, "1 comprimido");
    click("8h");
    click("Conferir e salvar");
    click("Salvar remédio");
    await screen.findByRole("alert");
    click("Voltar e corrigir");
    type(instructions, "2 comprimidos");
    click("Conferir e salvar");
    click("Salvar remédio");
    expect(await screen.findByRole("heading", { name: "Colesterol" })).toBeInTheDocument();
    expect(screen.getByText("2 comprimidos")).toBeInTheDocument();
    const [first, second] = client.createMedication.mock.calls.map(([, input]) => input.attemptId);
    expect(second).toBe(first);
    expect(client.updateMedication).toHaveBeenCalledWith("lucia", "salvo", expect.objectContaining({ instructions: "2 comprimidos" }));
  });

  it("muda um remédio existente", async () => {
    client.updateMedication.mockImplementation(async (personId, id, input) => ({ ...input, id, personId }));
    renderPage(<MedicationsPage />, "/family/medications");
    fireEvent.click(await screen.findByRole("button", { name: "Mudar Remédio da pressão" }));
    type(instructions, "2 comprimidos");
    click("Conferir e salvar");
    click("Salvar remédio");
    expect(await screen.findByRole("heading", { name: "Remédios de Lúcia" })).toBeInTheDocument();
    expect(screen.getByText("2 comprimidos")).toBeInTheDocument();
    expect(screen.getAllByRole("listitem")).toHaveLength(1);
    expect(client.updateMedication).toHaveBeenCalledWith(
      "lucia",
      "pressao",
      expect.objectContaining({ times: ["08:00", "20:00"] }),
    );
  });

  it("ao mudar, mostra exatamente os horários do remédio e deixa tirar", async () => {
    client.medications.mockResolvedValue([{ ...pressao, times: ["23:59", "12:00", "00:00", "07:15"] }]);
    client.updateMedication.mockImplementation(async (personId, id, input) => ({ ...input, id, personId }));
    renderPage(<MedicationsPage />, "/family/medications");
    fireEvent.click(await screen.findByRole("button", { name: "Mudar Remédio da pressão" }));
    const field = within(screen.getByRole("group", { name: "Horários" }));
    const chosen = () => field.getAllByRole("button", { pressed: true }).map((option) => option.textContent);
    expect(chosen()).toEqual(["0h", "7h15", "12h", "23h59"]);
    expect(field.getAllByRole("listitem").map((item) => item.textContent)).toEqual([
      "0h (meia-noite)",
      "7h15 da manhã",
      "12h (meio-dia)",
      "23h59 (11h59 da noite)",
    ]);
    const morning = within(field.getByRole("group", { name: "Manhã" }));
    expect(morning.getAllByRole("button").map((option) => option.textContent)).toEqual(["6h", "7h", "7h15", "8h"]);
    click("7h15");
    expect(chosen()).toEqual(["0h", "12h", "23h59"]);
    click("Conferir e salvar");
    click("Salvar remédio");
    await screen.findByRole("heading", { name: "Remédios de Lúcia" });
    expect(client.updateMedication).toHaveBeenCalledWith(
      "lucia",
      "pressao",
      expect.objectContaining({ times: ["00:00", "12:00", "23:59"] }),
    );
  });

  it("só remove depois de confirmar e diz que o histórico fica", async () => {
    renderPage(<MedicationsPage />, "/family/medications");
    fireEvent.click(await screen.findByRole("button", { name: "Remover Remédio da pressão" }));
    expect(within(screen.getByRole("alertdialog")).getByText(/continua no histórico/)).toBeInTheDocument();
    expect(client.removeMedication).not.toHaveBeenCalled();
    confirmDialog("Remover");
    expect(await screen.findByText("Nenhum remédio cadastrado.")).toBeInTheDocument();
    expect(client.removeMedication).toHaveBeenCalledWith("lucia", "pressao");
  });

  it("quem é apoio só vê a lista", async () => {
    window.localStorage.setItem("seniorease:family-person", "jorge");
    renderPage(<MedicationsPage />, "/family/medications");
    expect(await screen.findByRole("heading", { name: "Remédio da pressão" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Adicionar|Mudar|Remover/ })).not.toBeInTheDocument();
  });
});

describe("Atividades da família", () => {
  it("cria e exclui uma atividade", async () => {
    client.createTask.mockImplementation(async (ownerId, input) => ({
      id: input.title,
      ownerId,
      title: input.title,
      steps: input.stepInstructions.map((instruction, order) => ({
        id: String(order),
        order,
        instruction,
        completedAt: null,
      })),
      status: "pending",
      reminderAt: null,
      createdAt: new Date(),
      completedAt: null,
    }));
    renderPage(<ActivitiesPage />, "/family/activities");
    await screen.findByText("Nenhuma atividade cadastrada.");
    type("Título", "Regar as plantas");
    type("Passo 1", "Encher o regador");
    click("Criar atividade");
    expect(await screen.findByRole("heading", { name: "Regar as plantas" })).toBeInTheDocument();
    expect(client.createTask).toHaveBeenCalledWith("lucia", {
      title: "Regar as plantas",
      stepInstructions: ["Encher o regador"],
      attemptId: expect.any(String),
    });

    type("Título", "Consulta");
    type("Passo 1", "Levar os exames");
    click("Outro dia");
    click("Criar atividade");
    expect(screen.getByRole("alert")).toHaveTextContent("Escolha o dia");
    type("Dia", "2027-03-11");
    click("Criar atividade");
    expect(screen.getByRole("alert")).toHaveTextContent("Escolha a hora");
    click("14h");
    click("16h");
    expect(screen.queryByRole("button", { name: "14h", pressed: true })).not.toBeInTheDocument();
    click("Outro horário");
    type("Hora", "9");
    type("Minutos", "20");
    click("Criar atividade");
    expect(screen.getByRole("alert")).toHaveTextContent("Você escreveu 9h20");
    expect(client.createTask).toHaveBeenCalledTimes(1);
    click("Adicionar 9h20");
    expect(screen.getByText(/11 de março.*, às 9h20 da manhã\.$/)).toBeInTheDocument();
    click("Criar atividade");
    await screen.findByRole("heading", { name: "Consulta" });
    expect(client.createTask).toHaveBeenLastCalledWith("lucia", {
      title: "Consulta",
      stepInstructions: ["Levar os exames"],
      reminderAt: new Date("2027-03-11T09:20").toISOString(),
      attemptId: expect.any(String),
    });
    const [first, second] = client.createTask.mock.calls.map(([, input]) => input.attemptId);
    expect(second).not.toBe(first);
    expect(screen.getByRole("button", { name: "Sem data", pressed: true })).toBeInTheDocument();

    click("Excluir Consulta");
    confirmDialog("Excluir");
    click("Excluir Regar as plantas");
    confirmDialog("Excluir");
    expect(await screen.findByText("Nenhuma atividade cadastrada.")).toBeInTheDocument();
  });
});

describe("Rede de apoio da família", () => {
  it("muda a ordem com botões e diz que avisos ainda não são enviados", async () => {
    client.reorderNetwork.mockResolvedValue([
      { ...paulo, position: 0 },
      { ...ana, position: 1 },
    ]);
    renderPage(<NetworkPage />, "/family/network");
    fireEvent.click(await screen.findByRole("button", { name: "Subir Paulo" }));
    expect(await screen.findByText("Paulo agora está na posição 1.")).toBeInTheDocument();
    expect(client.reorderNetwork).toHaveBeenCalledWith("lucia", ["m2", "m1"]);
    expect(screen.getAllByRole("listitem")[0]).toHaveTextContent("Paulo");
    expect(screen.getByText(/ainda não envia avisos/)).toBeInTheDocument();

    click("Subir Paulo");
    expect(client.reorderNetwork).toHaveBeenCalledTimes(1);
  });

  it("muda espera e papel, recusando espera vazia", async () => {
    client.updateMember.mockResolvedValue([ana, { ...paulo, delayMinutes: 45, role: "responsible" }]);
    renderPage(<NetworkPage />, "/family/network");
    fireEvent.click(await screen.findByRole("button", { name: "Mudar Paulo" }));
    const form = within(screen.getByLabelText("Espera em minutos").closest("form")!);
    type("Espera em minutos", "");
    fireEvent.click(form.getByRole("button", { name: "Salvar" }));
    expect(form.getByRole("alert")).toBeInTheDocument();
    type("Espera em minutos", "45");
    fireEvent.click(form.getByRole("button", { name: "Responsável" }));
    fireEvent.click(form.getByRole("button", { name: "Salvar" }));
    expect(await screen.findByText("Espera: 45 minutos")).toBeInTheDocument();
    expect(client.updateMember).toHaveBeenCalledWith("lucia", "m2", { delayMinutes: 45, role: "responsible" });
  });

  it("convida alguém para a rede e copia o código", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    client.createInvite.mockResolvedValue(code);
    renderPage(<NetworkPage />, "/family/network");
    await screen.findByRole("heading", { name: "Convidar alguém" });
    type(/Essa pessoa é o quê de Lúcia/, "vizinha");
    click("Criar código");
    expect(await screen.findByText("K7MP")).toBeInTheDocument();
    expect(screen.getByText(/Vale por 48 horas/)).toBeInTheDocument();
    expect(client.createInvite).toHaveBeenCalledWith({
      personId: "lucia",
      role: "supporter",
      relationship: "vizinha",
    });
    click("Copiar código");
    expect(await screen.findByText("Código copiado.")).toBeInTheDocument();
    expect(writeText).toHaveBeenCalledWith("K7MP4XQ9");
  });

  it("quem é apoio só pode sair", async () => {
    window.localStorage.setItem("seniorease:family-person", "jorge");
    renderPage(<NetworkPage />, "/family/network");
    await screen.findByRole("heading", { name: "Ana, filha (você)" });
    expect(screen.queryByRole("button", { name: /Subir|Descer|Mudar|Remover|Criar/ })).not.toBeInTheDocument();
    client.overview.mockResolvedValue({ ...overview, caringFor: [lucia] });
    click("Sair da rede");
    confirmDialog("Sair");
    expect(await screen.findByRole("heading", { level: 1, name: "Rede de apoio de Lúcia" })).toBeInTheDocument();
    expect(client.removeMember).toHaveBeenCalledWith("jorge", "m1");
  });

  it("explica quando o último responsável tenta sair", async () => {
    client.removeMember.mockRejectedValue(new ApiError(409, "Escolha outra pessoa responsável antes de sair."));
    renderPage(<NetworkPage />, "/family/network");
    fireEvent.click(await screen.findByRole("button", { name: "Sair da rede" }));
    confirmDialog("Sair");
    expect(await screen.findByRole("alert")).toHaveTextContent("Escolha outra pessoa responsável antes de sair.");
    expect(screen.getByRole("heading", { name: "Ana, filha (você)" })).toBeInTheDocument();
  });
});

describe("Cadastro e opções", () => {
  const PERSON_PATH = "/family/person";
  const section = async (name: string) => within(await screen.findByRole("region", { name }));

  it("a tela da pessoa leva ao cadastro em qualquer papel", async () => {
    renderPage(<FamilyPage />);
    const entry = await screen.findByRole("link", { name: "Cadastro e opções" });
    expect(entry).toHaveAttribute("href", PERSON_PATH);
    click("Jorge");
    await screen.findByRole("heading", { level: 1, name: "Jorge" });
    expect(screen.getByRole("link", { name: "Cadastro e opções" })).toHaveAttribute("href", PERSON_PATH);
  });

  it("explica à única pessoa responsável o que fazer antes de sair", async () => {
    client.devices.mockResolvedValue([phone]);
    renderPage(<PersonPage />, PERSON_PATH);
    const leaving = await section("Parar de acompanhar");
    expect(leaving.getByText(/Você é a única pessoa responsável por Lúcia/)).toBeInTheDocument();
    expect(leaving.getByRole("link", { name: "Escolher outra pessoa responsável" })).toHaveAttribute("href", "/family/network");
    expect(screen.queryByRole("button", { name: "Sair da rede" })).not.toBeInTheDocument();

    const phones = await section("Celular de Lúcia");
    expect(await phones.findByText("Conectado: Celular Android.")).toBeInTheDocument();
    expect(phones.getByRole("link", { name: "Desconectar celular" })).toHaveAttribute("href", "/family/device");
    const deletion = await section("Excluir Lúcia");
    expect(deletion.getByRole("link", { name: "Excluir pessoa" })).toHaveAttribute("href", "/family/delete-person");
  });

  it.each([
    ["Conectar celular", "conecta o celular", []],
    ["Desconectar celular", "desconecta o celular", [phone]],
    ["Desconectar celulares", "desconecta os celulares", [phone, { ...phone, id: "d2", label: "iPhone" }]],
  ])("oferece só %s", async (label, task, devices) => {
    client.devices.mockResolvedValue(devices);
    renderPage(<PersonPage />, PERSON_PATH);
    const phones = await section("Celular de Lúcia");
    const action = await phones.findByRole("link", { name: label });
    expect(action).toHaveAttribute("href", "/family/device");
    expect(phones.getAllByRole("link")).toEqual([action]);
    expect(screen.getByText(new RegExp(`Aqui você ${task},`))).toBeInTheDocument();
  });

  it("não oferece ação errada enquanto a lista não chega nem quando ela falha", async () => {
    let fail: (cause: Error) => void = () => undefined;
    client.devices.mockImplementationOnce(() => new Promise((_resolve, reject) => (fail = reject)));
    renderPage(<PersonPage />, PERSON_PATH);
    await screen.findByRole("heading", { level: 1, name: "Cadastro de Lúcia" });
    await waitFor(() => expect(client.network).toHaveBeenCalled());
    expect(await screen.findByText("Carregando o cadastro")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /celular/i })).not.toBeInTheDocument();
    await act(async () => fail(new TypeError("fetch")));
    const phones = await section("Celular de Lúcia");
    expect(phones.getByRole("link", { name: "Ver celular" })).toHaveAttribute("href", "/family/device");
    fireEvent(window, new Event("focus"));
    expect(await phones.findByRole("link", { name: "Conectar celular" })).toBeInTheDocument();
  });

  it("quem divide a responsabilidade sai depois de confirmar e volta para Família", async () => {
    client.network.mockResolvedValue([ana, { ...paulo, role: "responsible" }]);
    renderPage(<PersonPage />, PERSON_PATH);
    fireEvent.click(await screen.findByRole("button", { name: "Sair da rede" }));
    expect(client.removeMember).not.toHaveBeenCalled();
    confirmDialog("Cancelar");
    click("Sair da rede");
    client.overview.mockResolvedValue({ ...overview, caringFor: [jorge] });
    confirmDialog("Sair");
    expect(await screen.findByText("Você saiu da rede de Lúcia.")).toBeInTheDocument();
    await waitFor(() => expect(navigation.push).toHaveBeenCalledWith("/family"));
    expect(client.removeMember).toHaveBeenCalledWith("lucia", "m1");
  });

  it("explica quando a outra pessoa responsável saiu antes", async () => {
    client.network.mockResolvedValueOnce([ana, { ...paulo, role: "responsible" }]);
    client.removeMember.mockRejectedValue(new ApiError(409, "Escolha outra pessoa responsável antes de fazer esta mudança."));
    renderPage(<PersonPage />, PERSON_PATH);
    fireEvent.click(await screen.findByRole("button", { name: "Sair da rede" }));
    confirmDialog("Sair");
    expect(await screen.findByRole("alert")).toHaveTextContent("Escolha outra pessoa responsável");
    expect(await screen.findByText(/Você é a única pessoa responsável por Lúcia/)).toBeInTheDocument();
    expect(navigation.push).not.toHaveBeenCalled();
  });

  it("apoio pode sair e entende quem faz o resto", async () => {
    window.localStorage.setItem("seniorease:family-person", "jorge");
    client.network.mockResolvedValue([{ ...ana, role: "supporter" }, { ...paulo, role: "responsible" }]);
    renderPage(<PersonPage />, PERSON_PATH);
    expect(await screen.findByRole("button", { name: "Sair da rede" })).toBeInTheDocument();
    expect(screen.getByText("Só quem é responsável pode conectar ou desconectar o celular: Paulo.")).toBeInTheDocument();
    expect(screen.getByText("Só quem é responsável pode excluir Jorge: Paulo.")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Excluir|desconectar/ })).not.toBeInTheDocument();
    expect(client.devices).not.toHaveBeenCalled();
  });

  it("mostra erro com nova tentativa quando a rede não carrega", async () => {
    client.network.mockRejectedValueOnce(new TypeError("fetch"));
    renderPage(<PersonPage />, PERSON_PATH);
    expect(await screen.findByRole("alert")).toHaveTextContent("Não foi possível conectar");
    click("Tentar de novo");
    expect(await screen.findByRole("heading", { name: "Parar de acompanhar" })).toBeInTheDocument();
  });
});

describe("Cadastro da pessoa e do celular", () => {
  it("exige o consentimento, cadastra e reconhece o celular conectado", async () => {
    vi.useFakeTimers();
    client.overview.mockResolvedValue(caringForNobody);
    client.createPerson.mockResolvedValue(lucia);
    client.createPairingCode.mockResolvedValue(code);
    renderPage(<NewPersonPage />, "/family/new-person");
    await act(() => vi.advanceTimersByTimeAsync(0));

    type("Nome da pessoa", " Lúcia ");
    type(/Você é o quê dela/, "filha");
    click("Cadastrar e conectar o celular");
    expect(screen.getByRole("alert")).toHaveTextContent("marque que ela sabe e concorda");
    expect(client.createPerson).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("checkbox"));
    click("Não, em outro lugar");
    choosePlace("Amazonas", /^Amazonas, maior parte/);
    click("Cadastrar e conectar o celular");
    await act(() => vi.advanceTimersByTimeAsync(0));
    expect(client.createPerson).toHaveBeenCalledWith({ name: "Lúcia", relationship: "filha", consentConfirmed: true, timeZone: "America/Manaus", attemptId: expect.any(String) });
    expect(screen.getByText("K7MP")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "QR code que leva ao código K7MP4XQ9" })).toBeInTheDocument();
    expect(screen.getByText(/Vale por 15 minutos/)).toBeInTheDocument();
    expect(screen.getByText('Toque em "Idoso".')).toBeInTheDocument();
    expect(screen.getByText(window.location.host)).toBeInTheDocument();
    expect(screen.getByText(/O aplicativo antigo não recebe as telas novas/)).toBeInTheDocument();
    expect(screen.getByText(/toque em "Conectar agora" para criar outro código/)).toBeInTheDocument();

    client.devices.mockResolvedValue([phone]);
    await act(() => vi.advanceTimersByTimeAsync(10_000));
    expect(screen.queryByText(/para criar outro código/)).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Celular conectado" })).toHaveFocus();
    expect(screen.queryByText("K7MP")).not.toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("mostra só os passos do celular escolhido, sem trocar o código nem parar de conferir", async () => {
    vi.useFakeTimers();
    client.createPairingCode.mockResolvedValue(code);
    renderPage(<DevicePage />, "/family/device");
    await act(() => vi.advanceTimersByTimeAsync(0));
    click("Criar código");
    await act(() => vi.advanceTimersByTimeAsync(0));

    const choice = within(screen.getByRole("group", { name: "O celular de Lúcia é:" }));
    expect(choice.getByRole("button", { name: "Android" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.queryByText(`${window.location.host}/install`)).not.toBeInTheDocument();

    await act(() => vi.advanceTimersByTimeAsync(6_000));
    fireEvent.click(choice.getByRole("button", { name: "iPhone" }));
    expect(choice.getByRole("button", { name: "iPhone" })).toHaveAttribute("aria-pressed", "true");
    expect(choice.getByRole("button", { name: "Android" })).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByText(`${window.location.host}/install`)).toBeInTheDocument();
    expect(screen.queryByRole("img", { name: /leva ao código/ })).not.toBeInTheDocument();
    expect(screen.getByRole("img", { name: "QR code que abre a tela de instalar" })).toBeInTheDocument();
    expect(screen.getByText(/serve só para instalar e não conecta/)).toBeInTheDocument();
    expect(screen.queryByText(/aplicativo antigo/)).not.toBeInTheDocument();
    expect(screen.getByText("K7MP")).toBeInTheDocument();
    expect(client.createPairingCode).toHaveBeenCalledTimes(1);

    client.devices.mockResolvedValue([phone]);
    await act(() => vi.advanceTimersByTimeAsync(4_000));
    expect(screen.getByRole("heading", { name: "Celular conectado" })).toBeInTheDocument();
  });

  it.each([
    ["#pronto=lucia", "Conectar o celular de Lúcia"],
    ["#conectado=lucia", "Celular conectado"],
  ])("depois de recarregar com %s continua mostrando o cadastro pronto", async (hash, heading) => {
    window.history.replaceState(null, "", hash);
    renderPage(<NewPersonPage />, "/family/new-person");
    expect(await screen.findByRole("heading", { name: "Cadastro de Lúcia pronto" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: heading })).toBeInTheDocument();
    expect(screen.queryByLabelText("Nome da pessoa")).not.toBeInTheDocument();
    expect(client.createPairingCode).not.toHaveBeenCalled();
  });

  it("ignora no endereço uma pessoa que não é da família", async () => {
    window.history.replaceState(null, "", "#conectado=outra");
    renderPage(<NewPersonPage />, "/family/new-person");
    expect(await screen.findByLabelText("Nome da pessoa")).toBeInTheDocument();
  });

  it("não cadastra de novo quando só o código falha", async () => {
    client.overview.mockResolvedValue(caringForNobody);
    client.createPerson.mockResolvedValue(lucia);
    client.createPairingCode.mockRejectedValueOnce(new TypeError("fetch")).mockResolvedValue(code);
    renderPage(<NewPersonPage />, "/family/new-person");
    await screen.findByRole("heading", { name: "Cadastrar uma pessoa" });
    type("Nome da pessoa", "Lúcia");
    type(/Você é o quê dela/, "filha");
    fireEvent.click(screen.getByRole("checkbox"));
    click("Cadastrar e conectar o celular");
    expect(await screen.findByRole("alert")).toHaveTextContent("Não foi possível conectar");
    click("Criar código");
    expect(await screen.findByText("K7MP")).toBeInTheDocument();
    expect(client.createPerson).toHaveBeenCalledTimes(1);
  });

  it("esconde o código vencido e cria outro", async () => {
    vi.useFakeTimers();
    client.createPairingCode.mockResolvedValue(code);
    renderPage(<DevicePage />, "/family/device");
    await act(() => vi.advanceTimersByTimeAsync(0));
    click("Criar código");
    await act(() => vi.advanceTimersByTimeAsync(0));
    expect(screen.getByText("K7MP")).toBeInTheDocument();
    await act(() => vi.advanceTimersByTimeAsync(15 * 60_000));
    expect(screen.queryByText("K7MP")).not.toBeInTheDocument();
    expect(screen.getByText(/O código venceu/)).toBeInTheDocument();
    click("Criar um código novo");
    await act(() => vi.advanceTimersByTimeAsync(0));
    expect(screen.getByText("K7MP")).toBeInTheDocument();
  });

  it("com celular conectado só desconecta, depois de confirmar, e então oferece conectar", async () => {
    client.devices.mockResolvedValue([phone]);
    renderPage(<DevicePage />, "/family/device");
    const action = await screen.findByRole("button", { name: "Desconectar Celular Android" });
    expect(screen.getByText("Ainda não foi usado")).toBeInTheDocument();
    expect(screen.getByText(/Para trocar de celular, desconecte este/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Criar código" })).not.toBeInTheDocument();
    expect(screen.queryByText(/já mostra o dia/)).not.toBeInTheDocument();
    fireEvent.click(action);
    expect(client.removeDevice).not.toHaveBeenCalled();
    client.devices.mockResolvedValue([]);
    confirmDialog("Desconectar");
    expect(await screen.findByRole("button", { name: "Criar código" })).toBeInTheDocument();
    expect(client.removeDevice).toHaveBeenCalledWith("lucia", "d1");
    expect(screen.getByText("Celular desconectado: Celular Android.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Desconectar/ })).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1 })).toHaveFocus();
  });

  it("quem tem dois celulares desconecta um de cada vez antes de conectar outro", async () => {
    const second = { ...phone, id: "d2", label: "iPhone" };
    client.devices.mockResolvedValue([phone, second]);
    renderPage(<DevicePage />, "/family/device");
    expect(await screen.findByRole("heading", { name: "Celulares conectados" })).toBeInTheDocument();
    client.devices.mockResolvedValue([second]);
    click("Desconectar Celular Android");
    confirmDialog("Desconectar");
    expect(await screen.findByRole("heading", { name: "Celular conectado" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Criar código" })).not.toBeInTheDocument();
    client.devices.mockResolvedValue([]);
    click("Desconectar iPhone");
    confirmDialog("Desconectar");
    expect(await screen.findByRole("button", { name: "Criar código" })).toBeInTheDocument();
  });

  it.each([
    ["pela espera do código", () => act(() => vi.advanceTimersByTimeAsync(10_000))],
    ["ao voltar para a aba", () => act(async () => void fireEvent(window, new Event("focus")))],
  ])("reconhece o celular novo %s, confirma e leva o foco", async (_name, wait) => {
    vi.useFakeTimers();
    client.createPairingCode.mockResolvedValue(code);
    renderPage(<DevicePage />, "/family/device");
    await act(() => vi.advanceTimersByTimeAsync(0));
    click("Criar código");
    await act(() => vi.advanceTimersByTimeAsync(0));
    client.devices.mockResolvedValue([phone]);
    await wait();
    expect(screen.getByRole("heading", { name: "Celular conectado" })).toHaveFocus();
    expect(screen.getByText("Celular Android já mostra o dia de Lúcia.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Desconectar Celular Android" })).toBeInTheDocument();
    expect(screen.queryByText("K7MP")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /código|Conectar/ })).not.toBeInTheDocument();
  });

  it("mantém o celular quando não consegue desconectar e atualiza quando outra pessoa desconecta", async () => {
    client.devices.mockResolvedValue([phone]);
    client.removeDevice.mockRejectedValueOnce(new TypeError("fetch"));
    renderPage(<DevicePage />, "/family/device");
    fireEvent.click(await screen.findByRole("button", { name: "Desconectar Celular Android" }));
    confirmDialog("Desconectar");
    expect(await screen.findByRole("alert")).toHaveTextContent("Não foi possível conectar");
    expect(screen.getByRole("button", { name: "Desconectar Celular Android" })).toBeInTheDocument();
    client.devices.mockResolvedValue([]);
    fireEvent(window, new Event("focus"));
    expect(await screen.findByRole("button", { name: "Criar código" })).toBeInTheDocument();
  });

  it("mostra erro com nova tentativa quando a lista de celulares não carrega", async () => {
    client.devices.mockRejectedValueOnce(new TypeError("fetch"));
    renderPage(<DevicePage />, "/family/device");
    expect(await screen.findByRole("alert")).toHaveTextContent("Não foi possível conectar");
    expect(screen.queryByRole("button", { name: "Criar código" })).not.toBeInTheDocument();
    click("Tentar de novo");
    expect(await screen.findByRole("button", { name: "Criar código" })).toBeInTheDocument();
  });

  it("apoio não mexe nos celulares", async () => {
    window.localStorage.setItem("seniorease:family-person", "jorge");
    renderPage(<DevicePage />, "/family/device");
    expect(await screen.findByText(/Só quem é responsável/)).toBeInTheDocument();
    expect(client.devices).not.toHaveBeenCalled();
  });
});

describe("Rascunho do cadastro", () => {
  const DRAFT_KEY = "seniorease:new-person-draft:ana";
  const open = async () => {
    const view = renderPage(<NewPersonPage />, "/family/new-person");
    await screen.findByRole("heading", { name: "Cadastrar uma pessoa" });
    return view;
  };
  const write = async () => {
    const view = await open();
    type("Nome da pessoa", "Lúcia");
    type(/Você é o quê dela/, "filha");
    click("Não, em outro lugar");
    choosePlace("Amazonas", /^Amazonas, maior parte/);
    fireEvent.click(screen.getByRole("checkbox"));
    return view;
  };

  it("volta preenchido, sem a concordância, e deixa começar de novo", async () => {
    const view = await write();
    expect(screen.queryByText("Guardamos o que você já escreveu")).not.toBeInTheDocument();
    expect(JSON.parse(window.localStorage.getItem(DRAFT_KEY)!)).toEqual({
      name: "Lúcia",
      relationship: "filha",
      timeZone: "America/Manaus",
      attemptId: expect.any(String),
      savedAt: expect.any(Number),
    });
    view.unmount();

    await open();
    expect(screen.getByRole("heading", { name: "Guardamos o que você já escreveu" })).toBeInTheDocument();
    expect(screen.getByLabelText("Nome da pessoa")).toHaveValue("Lúcia");
    expect(screen.getByLabelText(/Você é o quê dela/)).toHaveValue("filha");
    expect(screen.getByRole("button", { name: "Não, em outro lugar", pressed: true })).toBeInTheDocument();
    expect(chosenPlace()).toHaveTextContent("Horário de Manaus");
    expect(screen.getByRole("checkbox")).not.toBeChecked();

    click("Começar de novo");
    expect(screen.getByLabelText("Nome da pessoa")).toHaveValue("");
    expect(screen.getByRole("button", { name: "Sim, no mesmo", pressed: true })).toBeInTheDocument();
    expect(chosenPlace()).toHaveTextContent("Horário de Brasília");
    expect(screen.queryByRole("button", { name: "Começar de novo" })).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1 })).toHaveFocus();
    expect(window.localStorage.getItem(DRAFT_KEY)).toBeNull();
  });

  it("recarregado, repete a mesma tentativa e avisa quando a pessoa já foi salva com outros dados", async () => {
    client.createPerson.mockRejectedValueOnce(new TypeError("fetch"));
    const view = await write();
    click("Cadastrar e conectar o celular");
    await screen.findByRole("alert");
    view.unmount();

    client.createPerson.mockRejectedValueOnce(new ApiError(409, "x", { savedPerson: lucia }));
    await open();
    type("Nome da pessoa", "Lúcia Souza");
    fireEvent.click(screen.getByRole("checkbox"));
    click("Cadastrar e conectar o celular");
    expect(await screen.findByRole("heading", { name: "Lúcia já está no cadastro" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Abrir o cadastro de Lúcia" })).toBeInTheDocument();
    click("É outra pessoa");
    client.createPerson.mockResolvedValueOnce(lucia);
    client.createPairingCode.mockResolvedValue(code);
    click("Cadastrar e conectar o celular");
    expect(await screen.findByText("K7MP")).toBeInTheDocument();
    const [first, second, third] = client.createPerson.mock.calls.map(([input]) => input.attemptId);
    expect(second).toBe(first);
    expect(third).not.toBe(first);
  });

  it("Cancelar e concluir apagam o rascunho", async () => {
    const view = await write();
    fireEvent.click(screen.getByRole("link", { name: "Cancelar" }));
    expect(window.localStorage.getItem(DRAFT_KEY)).toBeNull();
    view.unmount();

    client.createPerson.mockResolvedValue(lucia);
    client.createPairingCode.mockResolvedValue(code);
    await write();
    click("Cadastrar e conectar o celular");
    expect(await screen.findByText("K7MP")).toBeInTheDocument();
    expect(window.localStorage.getItem(DRAFT_KEY)).toBeNull();
  });

  it("não mostra o rascunho para outra conta", async () => {
    (await write()).unmount();
    client.overview.mockResolvedValue({ ...overview, personId: "paulo" });
    await open();
    expect(screen.getByLabelText("Nome da pessoa")).toHaveValue("");
    expect(screen.queryByText("Guardamos o que você já escreveu")).not.toBeInTheDocument();
  });

  it("não guarda nada depois que a conta saiu em outra aba", async () => {
    await open();
    window.localStorage.clear();
    type("Nome da pessoa", "Lúcia");
    expect(window.localStorage.getItem(DRAFT_KEY)).toBeNull();
  });
});

describe("Excluir a pessoa", () => {
  const DELETE_PATH = "/family/delete-person";
  const openForm = async () => {
    renderPage(<DeletePersonPage />, DELETE_PATH);
    return screen.findByLabelText("Para confirmar, digite o nome: Lúcia");
  };

  it("diz o que se perde e quem perde o acesso, e exige o nome", async () => {
    await openForm();
    expect(screen.getByText("Todo o histórico")).toBeInTheDocument();
    expect(screen.getByText("Paulo também perde o acesso.")).toBeInTheDocument();
    expect(screen.getByText("Não dá para desfazer.")).toBeInTheDocument();
    for (const wrong of ["", "Jorge"]) {
      type(/Para confirmar/, wrong);
      click("Excluir Lúcia");
      expect(screen.getByRole("alert")).toHaveTextContent("O nome não confere.");
    }
    expect(client.deletePerson).not.toHaveBeenCalled();
  });

  it("exclui, mostra a confirmação e não volta para a tela anterior", async () => {
    client.deletePerson.mockResolvedValue(undefined);
    client.overview.mockResolvedValue({ ...overview, caringFor: [lucia] });
    await openForm();
    type(/Para confirmar/, " lucia ");
    click("Excluir Lúcia");
    await waitFor(() => expect(screen.getByRole("heading", { level: 1, name: "Lúcia não está mais no SeniorEase" })).toHaveFocus());
    expect(client.deletePerson).toHaveBeenCalledWith("lucia");
    expect(screen.getByRole("link", { name: "Voltar para Família" })).toHaveAttribute("href", "/family");
    expect(navigation.replace).not.toHaveBeenCalled();
  });

  it("explica quando outra pessoa excluiu antes", async () => {
    client.deletePerson.mockRejectedValue(new ApiError(404, "Pessoa não encontrada."));
    await openForm();
    client.overview.mockResolvedValue({ ...overview, caringFor: [jorge] });
    type(/Para confirmar/, "Lúcia");
    click("Excluir Lúcia");
    expect(await screen.findByRole("heading", { level: 1, name: "Lúcia não aparece mais para você" })).toBeInTheDocument();
  });

  it("mantém a pessoa e deixa tentar de novo quando falha", async () => {
    client.deletePerson.mockRejectedValue(new TypeError("fetch"));
    await openForm();
    type(/Para confirmar/, "Lúcia");
    click("Excluir Lúcia");
    expect(await screen.findByRole("alert")).toHaveTextContent("Não foi possível conectar");
    expect(screen.getByRole("button", { name: "Excluir Lúcia" })).toHaveAttribute("aria-disabled", "false");
  });

  it("apoio vê quem pode excluir, sem o botão", async () => {
    window.localStorage.setItem("seniorease:family-person", "jorge");
    const view = renderPage(<NetworkPage />, "/family/network");
    expect(await screen.findByText("Só quem é responsável pode excluir Jorge: Ana.")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Excluir pessoa" })).not.toBeInTheDocument();
    view.unmount();
    renderPage(<DeletePersonPage />, DELETE_PATH);
    expect(await screen.findByText("Só quem é responsável pode excluir Jorge: Ana.")).toBeInTheDocument();
    expect(screen.queryByLabelText(/Para confirmar/)).not.toBeInTheDocument();
  });

  it("responsável chega pela rede de apoio", async () => {
    renderPage(<NetworkPage />, "/family/network");
    expect(await screen.findByRole("link", { name: "Excluir pessoa" })).toHaveAttribute("href", DELETE_PATH);
  });
});

describe("Entrar em uma rede", () => {
  it("mostra o convite antes e só entra depois de aceitar", async () => {
    client.overview.mockResolvedValue(caringForNobody);
    client.previewInvite.mockResolvedValue({
      inviterName: "Ana",
      personName: "Lúcia",
      role: "supporter",
      relationship: "vizinha",
    });
    client.acceptInvite.mockResolvedValue({ ...overview, caringFor: [lucia] });
    renderPage(<JoinPage />, "/family/join");
    fireEvent.click(await screen.findByRole("button", { name: "Ver convite" }));
    expect(screen.getByRole("alert")).toHaveTextContent("8 letras e números");

    type("Código do convite", "k7mp-4xq9");
    click("Ver convite");
    await waitFor(() => expect(screen.getByRole("heading", { name: "Ajudar Lúcia?" })).toHaveFocus());
    expect(client.previewInvite).toHaveBeenCalledWith("K7MP4XQ9");
    expect(client.acceptInvite).not.toHaveBeenCalled();

    click("Aceitar convite");
    await waitFor(() => expect(navigation.push).toHaveBeenCalledWith("/family"));
    expect(client.acceptInvite).toHaveBeenCalledWith("K7MP4XQ9");
    expect(screen.getByRole("button", { name: "Entrando..." })).toHaveAttribute("aria-disabled", "true");
    expect(window.localStorage.getItem("seniorease:family-person")).toBe("lucia");
  });
});

describe("Histórico da família", () => {
  const snoozed = event("e2", {
    type: "dose_snoozed",
    at: "2026-12-22T11:05:00.000Z",
    actorName: "Lúcia",
    actorIsPerson: true,
  });
  const created = event("e3", {
    type: "medication_created",
    at: "2026-12-21T13:00:00.000Z",
    scheduledFor: null,
  });
  const joined = event("e4", {
    type: "member_joined",
    at: "2026-12-20T13:00:00.000Z",
    actorName: "Paulo",
    subject: "Paulo",
    scheduledFor: null,
  });

  it("agrupa por dia em frases simples e filtra", async () => {
    client.history.mockResolvedValue({ events: [event("e1"), snoozed, created, joined], nextCursor: null });
    renderPage(<HistoryPage />, "/family/history");
    expect(await screen.findByText("Ana confirmou Remédio da pressão (8h) no lugar de Lúcia")).toBeInTheDocument();
    expect(screen.getByText("Lúcia pediu para lembrar daqui a pouco: Remédio da pressão (8h)")).toBeInTheDocument();
    const main = within(screen.getByRole("main"));
    expect(main.getAllByRole("heading", { level: 2 }).map((heading) => heading.textContent)).toEqual([
      "Hoje, 22 de dezembro",
      "Ontem, 21 de dezembro",
      "Domingo, 20 de dezembro",
    ]);

    click("Mudanças");
    expect(screen.getAllByRole("listitem").map((item) => item.textContent)).toEqual([
      "10hAna cadastrou um remédio: Remédio da pressão",
      "10hPaulo entrou na rede de apoio",
    ]);
    click("Remédios");
    expect(screen.getAllByRole("listitem")).toHaveLength(3);
  });

  it("conta quando a confirmação demorou a chegar do celular", async () => {
    const late = event("e5", { type: "dose_confirmation_late", actorName: "Lúcia", actorIsPerson: true });
    client.history.mockResolvedValue({ events: [late, created], nextCursor: null });
    renderPage(<HistoryPage />, "/family/history");
    const text = "A confirmação de Remédio da pressão (8h) demorou a chegar do celular de Lúcia";
    expect(await screen.findByText(text)).toBeInTheDocument();
    click("Mudanças");
    expect(screen.queryByText(text)).toBeNull();
  });

  it("mostra a dose que ficou sem confirmação e guarda a hora de cada fuso", async () => {
    const missed = event("pressao@2026-12-20T11:00:00.000Z", {
      type: "dose_unconfirmed",
      at: "2026-12-20T11:00:00.000Z",
      scheduledFor: "2026-12-20T11:00:00.000Z",
      actorName: "",
    });
    const changed = event("e6", {
      type: "time_zone_changed",
      subject: "Horário de Manaus",
      timeZone: "America/Manaus",
      scheduledFor: null,
    });
    client.history.mockResolvedValue({ events: [changed, event("e1"), missed], nextCursor: null });
    renderPage(<HistoryPage />, "/family/history");
    expect(await screen.findByText("Remédio da pressão (8h): não confirmado")).toBeInTheDocument();
    expect(screen.getAllByRole("listitem").map((item) => item.textContent)).toEqual([
      "7h20Ana mudou o horário de Lúcia para: Horário de Manaus",
      "8h20Ana confirmou Remédio da pressão (8h) no lugar de Lúcia",
      "8hRemédio da pressão (8h): não confirmado",
    ]);
    click("Mudanças");
    expect(screen.queryByText(/não confirmado/)).not.toBeInTheDocument();
  });

  it("carrega mais sem repetir e leva o foco ao primeiro novo", async () => {
    client.history
      .mockResolvedValueOnce({ events: [event("e1"), snoozed], nextCursor: "c1" })
      .mockRejectedValueOnce(new TypeError("fetch"))
      .mockResolvedValueOnce({ events: [snoozed, created], nextCursor: null });
    renderPage(<HistoryPage />, "/family/history");
    fireEvent.click(await screen.findByRole("button", { name: "Ver mais" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Não foi possível conectar");
    click("Ver mais");
    const added = await screen.findByText("Ana cadastrou um remédio: Remédio da pressão");
    expect(added.closest("li")).toHaveFocus();
    expect(client.history).toHaveBeenLastCalledWith("lucia", "c1");
    expect(screen.getAllByRole("listitem")).toHaveLength(3);
    expect(screen.queryByRole("button", { name: "Ver mais" })).not.toBeInTheDocument();
  });

  it("conta a mudança de ordem sem repetir palavras", async () => {
    const reordered = event("e5", { type: "network_updated", subject: "Ordem da rede de apoio", scheduledFor: null });
    client.history.mockResolvedValue({ events: [reordered], nextCursor: null });
    renderPage(<HistoryPage />, "/family/history");
    expect(await screen.findByText("Ana mudou a ordem da rede de apoio")).toBeInTheDocument();
  });

  it("explica o histórico vazio", async () => {
    client.history.mockResolvedValue({ events: [], nextCursor: null });
    renderPage(<HistoryPage />, "/family/history");
    expect(await screen.findByText(/Nada no histórico ainda/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Ver mais" })).not.toBeInTheDocument();
  });
});
