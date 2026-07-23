import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { AccessibilityProvider } from "../../accessibility/accessibility-provider";
import DashboardPage from "./page";

describe("DashboardPage", () => {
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
});
