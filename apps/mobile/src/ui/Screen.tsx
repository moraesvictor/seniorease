import type { ReactNode } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { colors } from "../theme";

export function Screen({ children, centered }: { children: ReactNode; centered?: boolean }) {
  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={[styles.content, centered && styles.centered]}>{children}</ScrollView>
    </View>
  );
}

export function Card({ children, tone = "plain" }: { children: ReactNode; tone?: "plain" | "success" | "warning" }) {
  return <View style={[styles.card, tone !== "plain" && styles[tone]]}>{children}</View>;
}

const styles = StyleSheet.create({
  screen: { ...StyleSheet.absoluteFillObject, backgroundColor: colors.background },
  content: { flexGrow: 1, gap: 20, padding: 20, paddingBottom: 40 },
  centered: { justifyContent: "center" },
  card: {
    gap: 10,
    padding: 20,
    borderWidth: 1,
    borderRadius: 20,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  success: { borderColor: colors.success, backgroundColor: colors.successBackground },
  warning: { borderWidth: 2, borderColor: colors.warning, backgroundColor: colors.warningBackground },
});
