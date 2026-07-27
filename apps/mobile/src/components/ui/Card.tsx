import type { ReactNode } from "react";
import { View, type StyleProp, type ViewStyle } from "react-native";
import { useAccessibility } from "../../accessibility/useAccessibility";

export interface CardProps {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}

/** Container com borda/raio/espaçamento padrão — a "caixa" usada em formulários, itens de lista, etc. */
export function Card({ children, style }: CardProps) {
  const { tokens } = useAccessibility();

  return (
    <View
      style={[
        {
          borderWidth: 2,
          borderColor: tokens.border,
          borderRadius: 8,
          padding: tokens.spacing * 2,
          gap: tokens.spacing,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}
