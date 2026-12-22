"use client";

import { useEffect } from "react";
import { CheckCircleIcon } from "./ui/icons";

/**
 * Aviso de conclusão com feedback positivo (requisito obrigatório). Quando
 * `reinforced` está ativo (vem de AccessibilitySettings.reinforcedFeedback),
 * a mensagem fica maior e some mais devagar — em vez de mudar de
 * comportamento em cada tela na mão, centralizamos essa regra aqui.
 */
export function FeedbackBanner({
  message,
  reinforced,
  onDismiss,
}: {
  message: string;
  reinforced: boolean;
  onDismiss: () => void;
}) {
  useEffect(() => {
    const timeout = setTimeout(onDismiss, reinforced ? 6000 : 3000);
    return () => clearTimeout(timeout);
  }, [message, reinforced, onDismiss]);

  return (
    <p className={`feedback-banner${reinforced ? " feedback-banner-reinforced" : ""}`} role="status">
      <CheckCircleIcon />
      {message}
    </p>
  );
}
