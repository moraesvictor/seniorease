import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { AccessibilityProvider } from "@/accessibility/accessibility-provider";
import DashboardPage from "./page";

describe("DashboardPage", () => {
  afterEach(() => {
    cleanup();
    window.localStorage.clear();
  });

  it("mostra os controles obrigatórios do painel de personalização", () => {
    render(
      <AccessibilityProvider>
        <DashboardPage />
      </AccessibilityProvider>,
    );

    expect(screen.getByRole("heading", { name: "Painel de Personalização" })).toBeInTheDocument();
    expect(screen.getByText("Tamanho da fonte")).toBeInTheDocument();
    expect(screen.getByText("Nível de contraste")).toBeInTheDocument();
    expect(screen.getByText("Espaçamento entre elementos")).toBeInTheDocument();
  });

  it("marca somente a opção escolhida, com ícone e estado para leitor de tela", () => {
    render(
      <AccessibilityProvider>
        <DashboardPage />
      </AccessibilityProvider>,
    );

    const group = within(screen.getByRole("group", { name: "Tamanho da fonte" }));
    fireEvent.click(group.getByRole("button", { name: "Grande" }));

    const selected = group.getAllByRole("button", { pressed: true });
    expect(selected).toHaveLength(1);
    expect(selected[0]).toHaveAccessibleName("Grande");
    expect(selected[0]?.querySelector("svg")).toBeInTheDocument();
    expect(group.getByRole("button", { name: "Médio" }).querySelector("svg")).toBeNull();
  });
});
