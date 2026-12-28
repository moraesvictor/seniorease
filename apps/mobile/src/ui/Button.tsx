import { Pressable, StyleSheet } from "react-native";
import { colors } from "../theme";
import { Text } from "./Text";

interface Props {
  label: string;
  accessibilityLabel?: string;
  variant?: "primary" | "secondary" | "take";
  onPress: () => void;
}

const LOOKS = {
  primary: { background: colors.primary, border: colors.primary, text: colors.onPrimary },
  secondary: { background: colors.surface, border: colors.strongBorder, text: colors.text },
  take: { background: colors.highlight, border: colors.highlight, text: colors.text },
};

export function Button({ label, accessibilityLabel = label, variant = "primary", onPress }: Props) {
  const look = LOOKS[variant];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        variant === "take" && styles.take,
        { backgroundColor: look.background, borderColor: look.border, opacity: pressed ? 0.8 : 1 },
      ]}
    >
      <Text strong color={look.text} style={styles.label}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 64,
    justifyContent: "center",
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderWidth: 2,
    borderRadius: 12,
  },
  take: { minHeight: 80 },
  label: { textAlign: "center" },
});
