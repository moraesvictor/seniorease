import { afterEach, describe, expect, it } from "vitest";
import { readPersonDraft, savePersonDraft } from "./family/person-draft";
import { endSession, expireSession, forgetAccount, internalPath, sessionExpired, signOut, startPath, startSession, takeReturnPath } from "./session";

describe("volta depois de entrar", () => {
  afterEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
  });

  it("guarda a tela uma vez só", () => {
    startSession("token", "account");
    expireSession("/family/medications?x=1");
    expect(sessionExpired()).toBe(true);
    expect(window.localStorage.getItem("seniorease:token")).toBeNull();
    expect(takeReturnPath()).toBe("/family/medications?x=1");
    expect(sessionExpired()).toBe(false);
    expect(takeReturnPath()).toBe("/family");
  });

  it("sair por vontade própria não guarda a tela", () => {
    expireSession("/profile");
    endSession();
    expect(sessionExpired()).toBe(false);
  });

  it.each([
    ["sair", signOut],
    ["excluir a conta", forgetAccount],
  ])("%s apaga o rascunho do cadastro", (_name, leave) => {
    savePersonDraft("ana", { name: "Lúcia", relationship: "filha", timeZone: "America/Sao_Paulo" });
    leave();
    expect(readPersonDraft("ana")).toBeNull();
  });

  it("a sessão que venceu sozinha mantém o rascunho do cadastro", () => {
    const draft = { name: "Lúcia", relationship: "filha", timeZone: "America/Sao_Paulo" };
    savePersonDraft("ana", draft);
    expireSession("/family/new-person");
    expect(readPersonDraft("ana")).toEqual(draft);
  });

  it.each([
    "https://example.com/family",
    "//example.com/family",
    "/\\example.com/family",
    "/family/../login",
    "javascript:alert(1)",
    "/login",
    "/familyx",
    "",
    null,
  ])("troca %s pela tela da família", (path) => {
    expect(internalPath(path)).toBe("/family");
  });
});

describe("tela de abertura do aplicativo", () => {
  afterEach(() => window.localStorage.clear());

  it("celular da pessoa idosa vai para Hoje, mesmo se precisar conectar de novo", () => {
    startSession("token", "device");
    expect(startPath()).toBe("/today");
    window.localStorage.removeItem("seniorease:token");
    expect(startPath()).toBe("/today");
  });

  it("conta conectada vai para Família", () => {
    startSession("token", "account");
    expect(startPath()).toBe("/family");
  });

  it("sem ninguém conectado, e depois de sair, mostra a primeira tela", () => {
    expect(startPath()).toBe("/");
    startSession("token", "account");
    signOut();
    expect(startPath()).toBe("/");
  });
});
