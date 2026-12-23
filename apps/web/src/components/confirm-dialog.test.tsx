import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ConfirmDialog } from "./confirm-dialog";

describe("ConfirmDialog", () => {
  it("começa em Cancelar e mantém o teclado dentro da janela", () => {
    const onCancel = vi.fn();
    const onConfirm = vi.fn();
    render(
      <>
        <button>Atrás da janela</button>
        <ConfirmDialog
          open
          title="Remover?"
          description="Não dá para desfazer."
          confirmLabel="Remover"
          onConfirm={onConfirm}
          onCancel={onCancel}
        />
      </>,
    );
    const cancel = screen.getByRole("button", { name: "Cancelar" });
    const confirm = screen.getByRole("button", { name: "Remover" });
    expect(cancel).toHaveFocus();
    fireEvent.keyDown(window, { key: "Tab" });
    expect(confirm).toHaveFocus();
    fireEvent.keyDown(window, { key: "Tab" });
    expect(cancel).toHaveFocus();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(onCancel).toHaveBeenCalledOnce();
    expect(onConfirm).not.toHaveBeenCalled();
  });
});
