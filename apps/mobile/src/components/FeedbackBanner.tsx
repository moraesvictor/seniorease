import { useEffect, useRef } from "react";
import { Animated, Text } from "react-native";
import type { computeTokens } from "../accessibility/tokens";

type Tokens = ReturnType<typeof computeTokens>;

/**
 * Aviso de conclusão com feedback positivo (requisito obrigatório). Quando
 * `reinforced` está ativo (AccessibilitySettings.reinforcedFeedback), a
 * mensagem fica maior e some mais devagar — mesma regra do FeedbackBanner
 * da versão Web, pra manter coerência entre plataformas. A entrada é
 * animada (suave) mas aparece instantaneamente quando `reducedMotion` está
 * ativo (AccessibilitySettings.reducedMotion) — animação controlável.
 */
export function FeedbackBanner({
  message,
  reinforced,
  reducedMotion,
  tokens,
  onDismiss,
}: {
  message: string;
  reinforced: boolean;
  reducedMotion: boolean;
  tokens: Tokens;
  onDismiss: () => void;
}) {
  const opacity = useRef(new Animated.Value(reducedMotion ? 1 : 0)).current;

  useEffect(() => {
    opacity.setValue(reducedMotion ? 1 : 0);
    Animated.timing(opacity, {
      toValue: 1,
      duration: reducedMotion ? 0 : 250,
      useNativeDriver: true,
    }).start();

    const timeout = setTimeout(onDismiss, reinforced ? 6000 : 3000);
    return () => clearTimeout(timeout);
  }, [message, reinforced, reducedMotion, onDismiss, opacity]);

  return (
    <Animated.View
      accessibilityRole="alert"
      style={{
        opacity,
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
    </Animated.View>
  );
}
