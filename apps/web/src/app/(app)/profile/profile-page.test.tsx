import { DEFAULT_ACCESSIBILITY_SETTINGS, type CaredPerson } from "@seniorease/domain";
import { cleanup, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { makeOverview, mockApi, renderWithCare } from "@/modules/care/testing";
import ProfilePage from "./page";

const person = (name: string, role: CaredPerson["role"]): CaredPerson => ({
  personId: name,
  name,
  role,
  relationship: "filha",
  timeZone: "America/Sao_Paulo",
});
const open = (caringFor: CaredPerson[]) =>
  renderWithCare(<ProfilePage />, { access: "account", overview: makeOverview({ access: "account", caringFor }) });
const values = async (term: string) =>
  [...(await screen.findByText(term)).parentElement!.querySelectorAll("dd")].map((value) => value.textContent);

describe("ProfilePage", () => {
  beforeEach(() => {
    window.localStorage.setItem("seniorease:token", "token");
    mockApi({
      "GET /profile": { id: "ana", name: "Ana", email: "ana@example.com", accessibilitySettings: DEFAULT_ACCESSIBILITY_SETTINGS },
    });
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    window.localStorage.clear();
  });

  it("mostra o tipo de perfil e o papel com cada pessoa", async () => {
    open([person("Dona Lúcia", "responsible"), person("Jorge", "supporter")]);
    expect(await values("Tipo de perfil")).toEqual(["Rede de apoio"]);
    expect(await values("Quem você ajuda")).toEqual(["Dona Lúcia, responsável", "Jorge, apoio"]);
  });

  it("diz quando ainda não ajuda ninguém", async () => {
    open([]);
    expect(await values("Quem você ajuda")).toEqual(["Você ainda não ajuda ninguém."]);
    expect(screen.getByRole("link", { name: "Ver como instalar" })).toHaveAttribute("href", "/install");
  });

  it("sem os dados da rede, mostra o resto do perfil e nenhum tipo", async () => {
    renderWithCare(<ProfilePage />, { access: "account", overview: null, error: "x" });
    expect(await screen.findByText("ana@example.com")).toBeInTheDocument();
    expect(screen.queryByText("Tipo de perfil")).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Excluir minha conta" })).toBeInTheDocument();
  });
});
