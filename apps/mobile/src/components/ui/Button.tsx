import type { ReactNode } from "react";
import { Pressable, Text, type StyleProp, type ViewStyle } from "react-native";
import { useAccessibility } from "../../accessibility/useAccessibility";

export interface ButtonProps {
  children: ReactNode;
  onPress: () => void;
  disabled?: boolean;
  variant?: "primary" | "secondary" | "danger";
  /** Marca visualmente a opção selecionada (ex: botões de seleção do Painel de Personalização). */
  pressed?: boolean;
  style?: StyleProp<ViewStyle>;
}

/**
 * Botão padrão do app. Sempre garante a área mínima de toque dos tokens de
 * acessibilidade — nenhuma tela deve montar um `Pressable` estilizado na mão.
 */
export function Button({ children, onPress, disabled, variant = "primary", pressed, style }: ButtonProps) {
  const { tokens } = useAccessibility();

  const palette = pressed
    ? { background: tokens.text, text: tokens.background, border: tokens.text }
    : variant === "danger"
      ? { background: tokens.danger, text: tokens.dangerText, border: tokens.danger }
      : variant === "secondary"
        ? { background: tokens.background, text: tokens.text, border: tokens.border }
        : { background: tokens.primary, text: tokens.primaryText, border: tokens.primary };

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled, selected: pressed }}
      onPress={onPress}
      disabled={disabled}
      style={[
        {
          minHeight: tokens.minTouchTarget,
          minWidth: tokens.minTouchTarget,
          justifyContent: "center",
          alignItems: "center",
          paddingHorizontal: tokens.spacing * 2,
          borderRadius: 8,
          borderWidth: 2,
          borderColor: palette.border,
          backgroundColor: palette.background,
          opacity: disabled ? 0.6 : 1,
        },
        style,
      ]}
    >
      <Text style={{ color: palette.text, fontSize: tokens.fontSize, fontWeight: "600" }}>{children}</Text>
    </Pressable>
  );
}
