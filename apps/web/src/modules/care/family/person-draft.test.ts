import { afterEach, describe, expect, it, vi } from "vitest";
import { forgetPersonDraft, forgetPersonDrafts, readPersonDraft, savePersonDraft } from "./person-draft";

const DAY = 24 * 60 * 60_000;
const KEY = "seniorease:new-person-draft:ana";
const draft = { name: "Lúcia", relationship: "filha", timeZone: "America/Manaus" };

describe("rascunho do cadastro", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    window.localStorage.clear();
  });

  it("vale 7 dias e some depois, também o de outra conta", () => {
    vi.useFakeTimers();
    savePersonDraft("ana", draft);
    vi.advanceTimersByTime(7 * DAY - 1);
    expect(readPersonDraft("ana")).toEqual(draft);
    vi.advanceTimersByTime(1);
    expect(readPersonDraft("paulo")).toBeNull();
    expect(window.localStorage.getItem(KEY)).toBeNull();
  });

  it("não guarda o cadastro em branco", () => {
    savePersonDraft("ana", draft);
    savePersonDraft("ana", { ...draft, name: " ", relationship: "" });
    expect(window.localStorage.getItem(KEY)).toBeNull();
  });

  it.each([
    ["texto quebrado", "{"],
    ["nulo", "null"],
    ["nome que não é texto", JSON.stringify({ ...draft, name: 1, savedAt: Date.now() })],
    ["nome enorme", JSON.stringify({ ...draft, name: "a".repeat(201), savedAt: Date.now() })],
    ["fuso inventado", JSON.stringify({ ...draft, timeZone: "America/Lugar_Nenhum", savedAt: Date.now() })],
    ["sem data", JSON.stringify(draft)],
    ["data no futuro", JSON.stringify({ ...draft, savedAt: Date.now() + DAY })],
  ])("descarta %s", (_name, text) => {
    window.localStorage.setItem(KEY, text);
    expect(readPersonDraft("ana")).toBeNull();
    expect(window.localStorage.getItem(KEY)).toBeNull();
  });

  it("segue sem rascunho quando o navegador não deixa guardar", () => {
    vi.spyOn(window, "localStorage", "get").mockImplementation(() => {
      throw new DOMException("x", "SecurityError");
    });
    expect(() => {
      savePersonDraft("ana", draft);
      forgetPersonDraft("ana");
      forgetPersonDrafts();
    }).not.toThrow();
    expect(readPersonDraft("ana")).toBeNull();
  });
});
