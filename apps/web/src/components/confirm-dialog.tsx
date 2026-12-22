"use client";

import { useEffect, useRef } from "react";
import { Button } from "./ui/Button";

/**
 * Modal de confirmação acessível para ações críticas — nunca o
 * `window.confirm()` nativo (inconsistente visualmente e sem respeitar os
 * tokens de acessibilidade). Só deve ser exibido quando
 * `AccessibilitySettings.requireExtraConfirmation` estiver ativo; quem
 * decide isso é o componente que usa este modal, não ele mesmo.
 *
 * Sem "clique fora para fechar" de propósito — por acessibilidade,
 * preferimos sempre um botão visível equivalente (Cancelar) e a tecla Esc,
 * nunca uma interação escondida no fundo do modal.
 */
export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = "Confirmar",
  cancelLabel = "Cancelar",
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const confirmButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    confirmButtonRef.current?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onCancel();
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onCancel]);

  if (!open) return null;

  return (
    <div className="se-dialog-backdrop">
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-dialog-title"
        aria-describedby="confirm-dialog-description"
        className="se-dialog"
      >
        <h2 id="confirm-dialog-title">
          {title}
        </h2>
        <p id="confirm-dialog-description">
          {description}
        </p>
        <div className="se-actions">
          <Button variant="secondary" onClick={onCancel}>
            {cancelLabel}
          </Button>
          <Button variant="danger" ref={confirmButtonRef} onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}
