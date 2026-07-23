import { useEffect } from "react";
import { Text, View } from "react-native";
import type { computeTokens } from "../accessibility/tokens";

type Tokens = ReturnType<typeof computeTokens>;

/**
 * Aviso de conclusão com feedback positivo (requisito obrigatório). Quando
 * `reinforced` está ativo (AccessibilitySettings.reinforcedFeedback), a
 * mensagem fica maior e some mais devagar — mesma regra do FeedbackBanner
 * da versão Web, pra manter coerência entre plataformas.
 */
export function FeedbackBanner({
  message,
  reinforced,
  tokens,
  onDismiss,
}: {
  message: string;
  reinforced: boolean;
  tokens: Tokens;
  onDismiss: () => void;
}) {
  useEffect(() => {
    const timeout = setTimeout(onDismiss, reinforced ? 6000 : 3000);
    return () => clearTimeout(timeout);
  }, [message, reinforced, onDismiss]);

  return (
    <View
      accessibilityRole="alert"
      style={{
        backgroundColor: "#e6f4ea",
        borderLeftWidth: reinforced ? 6 : 0,
        borderLeftColor: "#1e7a34",
        borderRadius: 8,
        padding: tokens.spacing * 1.5,
        marginBottom: tokens.spacing,
      }}
    >
      <Text style={{ color: "#1e7a34", fontSize: reinforced ? tokens.fontSize * 1.1 : tokens.fontSize, fontWeight: reinforced ? "700" : "600" }}>
        {message}
      </Text>
    </View>
  );
}
