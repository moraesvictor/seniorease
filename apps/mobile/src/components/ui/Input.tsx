import { Text, TextInput, View, type TextInputProps } from "react-native";
import { useAccessibility } from "../../accessibility/useAccessibility";

export interface InputProps extends TextInputProps {
  label?: string;
  error?: string;
}

/**
 * Input padrão do app: tamanho mínimo de toque e cores ligadas aos tokens de
 * contraste — nenhuma tela deve estilizar um `TextInput` na mão.
 */
export function Input({ label, error, style, accessibilityLabel, ...rest }: InputProps) {
  const { tokens } = useAccessibility();

  return (
    <View style={{ gap: 4 }}>
      {label && <Text style={{ fontSize: tokens.fontSize, color: tokens.text }}>{label}</Text>}
      <TextInput
        accessibilityLabel={accessibilityLabel ?? label}
        placeholderTextColor={tokens.border}
        style={[
          {
            minHeight: tokens.minTouchTarget,
            borderWidth: 2,
            borderColor: tokens.border,
            borderRadius: 8,
            paddingHorizontal: tokens.spacing * 2,
            fontSize: tokens.fontSize,
            color: tokens.text,
            backgroundColor: tokens.background,
          },
          style,
        ]}
        {...rest}
      />
      {error && (
        <Text accessibilityRole="alert" style={{ color: tokens.danger, fontSize: tokens.fontSize }}>
          {error}
        </Text>
      )}
    </View>
  );
}
