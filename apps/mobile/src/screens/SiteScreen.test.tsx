import { act, fireEvent, render, screen } from "@testing-library/react-native";
import MedicationAlarm from "../../modules/medication-alarm";
import { SiteScreen } from "./SiteScreen";

const SITE = "https://seniorease-web.onrender.com";
const listeners: Record<string, () => void> = {};
const mockInject = jest.fn();
const mockReload = jest.fn();

jest.mock("react-native-webview", () => {
  const { useImperativeHandle } = jest.requireActual("react");
  const { View } = jest.requireActual("react-native");
  return {
    WebView: ({ ref, ...props }: { ref: never }) => {
      useImperativeHandle(ref, () => ({ injectJavaScript: mockInject, reload: mockReload, goBack: jest.fn() }));
      return <View testID="site" {...props} />;
    },
  };
});

jest.mock("../../modules/medication-alarm", () => ({
  __esModule: true,
  default: {
    connect: jest.fn(),
    disconnect: jest.fn(),
    sync: jest.fn(),
    confirm: jest.fn(),
    takeMedicinesRequest: jest.fn(),
    test: jest.fn(),
    openSettings: jest.fn(),
    prepareWebView: jest.fn(() => Promise.resolve(true)),
    getState: jest.fn(),
    getReadiness: jest.fn(),
    addListener: jest.fn(),
  },
}));

const alarm = MedicationAlarm as unknown as Record<keyof typeof MedicationAlarm, jest.Mock>;
const state = { connected: false, personName: "", syncedAt: 0, waitingToSend: 0, doses: [] };
const site = () => screen.getByTestId("site", { includeHiddenElements: true });
const say = (message: object, url = SITE) =>
  fireEvent(site(), "message", { nativeEvent: { data: JSON.stringify(message), url } });

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  alarm.getState.mockReturnValue(state);
  alarm.getReadiness.mockReturnValue({ problems: [], manufacturer: "google" });
  alarm.takeMedicinesRequest.mockReturnValue(false);
  alarm.addListener.mockImplementation((name, listener) => {
    listeners[name] = listener;
    return { remove: jest.fn() };
  });
  render(<SiteScreen />);
});

afterEach(() => jest.useRealTimers());

it("explains the wait and opens when the real page is ready", () => {
  expect(screen.getByText("Abrindo o SeniorEase")).toBeOnTheScreen();
  act(() => jest.advanceTimersByTime(7_000));
  expect(screen.getByText(/Pode levar até 1 minuto/)).toBeOnTheScreen();
  say({ type: "page-ready" });
  expect(screen.queryByText("Abrindo o SeniorEase")).toBeNull();
});

it("keeps trying while the server wakes up and then offers another try", () => {
  fireEvent(site(), "httpError", { nativeEvent: { statusCode: 503 } });
  act(() => jest.advanceTimersByTime(6_000));
  expect(mockReload).toHaveBeenCalledTimes(1);
  act(() => jest.advanceTimersByTime(100_000));
  expect(screen.getByText("Não deu para abrir agora")).toBeOnTheScreen();
  fireEvent.press(screen.getByRole("button", { name: "Tentar de novo" }));
  expect(screen.getByText("Abrindo o SeniorEase")).toBeOnTheScreen();
});

it("shows the stored medicines without internet and confirms one", () => {
  const dose = { medicationId: "m", scheduledFor: Date.now() - 1_000, time: "08:00", name: "Losartana", instructions: "", confirmed: false };
  alarm.getState.mockReturnValue({ ...state, connected: true, syncedAt: Date.now(), doses: [dose] });
  act(() => listeners.onChanged!());
  fireEvent(site(), "error", { nativeEvent: { code: -2 } });
  expect(screen.getByText("Sem internet")).toBeOnTheScreen();
  fireEvent.press(screen.getByRole("button", { name: "Já tomei Losartana, das 08:00" }));
  fireEvent.press(screen.getByRole("button", { name: "Já tomei Losartana, das 08:00" }));
  expect(alarm.confirm).toHaveBeenCalledTimes(1);
  expect(alarm.confirm).toHaveBeenCalledWith("m", dose.scheduledFor);
  expect(screen.getByText("Anotado!")).toBeOnTheScreen();
});

it("connects the alarm, answers with its status and opens the settings when something is missing", () => {
  alarm.getReadiness.mockReturnValue({ problems: ["battery"], manufacturer: "google" });
  say({ type: "page-ready" });
  mockInject.mockClear();
  say({ type: "session", access: "device", token: "t", personId: "p" });
  expect(alarm.connect).toHaveBeenCalledWith("https://seniorease-api.onrender.com", "t", "p");
  expect(mockInject).toHaveBeenCalledWith(expect.stringContaining('"problems":["battery"]'));
  expect(screen.getByText("Ajustes do alarme")).toBeOnTheScreen();
});

it.each([null, "account"])("erases the alarms when the session becomes %s", (access) => {
  alarm.getState.mockReturnValue({ ...state, connected: true });
  say({ type: "session", access });
  expect(alarm.disconnect).toHaveBeenCalledTimes(1);
});

it("ignores a session sent by another origin", () => {
  say({ type: "session", access: "device", token: "t", personId: "p" }, "https://evil.com");
  expect(alarm.connect).not.toHaveBeenCalled();
});

it("opens the day when the alarm asks for the medicines", () => {
  say({ type: "page-ready" });
  say({ type: "open-alarm-settings" });
  expect(screen.getByText("Ajustes do alarme")).toBeOnTheScreen();
  alarm.takeMedicinesRequest.mockReturnValueOnce(true);
  act(() => listeners.onMedicinesRequested!());
  expect(screen.queryByText("Ajustes do alarme")).toBeNull();
  expect(mockInject).toHaveBeenLastCalledWith(expect.stringContaining('location.assign("/today")'));
});

it("passes changes in both directions", () => {
  say({ type: "page-ready" });
  say({ type: "doses-changed" });
  expect(alarm.sync).toHaveBeenCalledTimes(1);
  act(() => listeners.onDelivered!());
  expect(mockInject).toHaveBeenLastCalledWith(expect.stringContaining('"type":"doses-changed"'));
});
