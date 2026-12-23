import { cleanup, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { startSession } from "@/modules/care/session";
import { makeOverview, mockApi, plants, renderWithCare } from "@/modules/care/testing";
import TasksPage from "./page";

describe("TasksPage", () => {
  beforeEach(() => startSession("token", "account"));

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    window.localStorage.clear();
  });

  it("esconde criação e exclusão de quem tem responsável", async () => {
    mockApi({ "GET /tasks": [plants] });
    renderWithCare(<TasksPage />);

    expect(await screen.findByText(/Ana Souza cuida das suas atividades\./)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Concluir esta etapa" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Criar atividade" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Excluir" })).toBeNull();
  });

  it("mantém criação e exclusão para quem cuida de si", async () => {
    mockApi({ "GET /tasks": [plants] });
    renderWithCare(<TasksPage />, { overview: makeOverview({ managed: false, network: [], access: "account" }) });

    expect(await screen.findByRole("button", { name: "Criar atividade" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Excluir" })).toBeInTheDocument();
  });
});
