"use client";

import { useEffect, useRef } from "react";
import { Button } from "./ui/Button";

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
  const cancelButtonRef = useRef<HTMLButtonElement>(null);
  const confirmButtonRef = useRef<HTMLButtonElement>(null);
  const cancel = useRef(onCancel);

  useEffect(() => {
    cancel.current = onCancel;
  }, [onCancel]);

  useEffect(() => {
    if (!open) return;
    const trigger = document.activeElement;
    cancelButtonRef.current?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") cancel.current();
      if (event.key !== "Tab") return;
      event.preventDefault();
      const isCancelFocused = document.activeElement === cancelButtonRef.current;
      (isCancelFocused ? confirmButtonRef : cancelButtonRef).current?.focus();
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus();
    };
  }, [open]);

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
          <Button variant="secondary" ref={cancelButtonRef} onClick={onCancel}>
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
