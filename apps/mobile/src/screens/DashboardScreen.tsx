import { CONTRAST_LEVELS, FONT_SCALES, SPACING_SCALES, type AccessibilitySettings } from "@seniorease/domain";
import type { ReactNode } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useAccessibility } from "../accessibility/useAccessibility";
import type { computeTokens } from "../accessibility/tokens";

type Tokens = ReturnType<typeof computeTokens>;

const FONT_SCALE_LABELS: Record<AccessibilitySettings["fontScale"], string> = {
  small: "Pequeno",
  medium: "Médio",
  large: "Grande",
  "extra-large": "Muito grande",
};

const CONTRAST_LABELS: Record<AccessibilitySettings["contrastLevel"], string> = {
  normal: "Normal",
  high: "Alto",
  maximum: "Máximo",
};

const SPACING_LABELS: Record<AccessibilitySettings["spacingScale"], string> = {
  comfortable: "Confortável",
  relaxed: "Relaxado",
  spacious: "Espaçoso",
};

export function DashboardScreen() {
  const { settings, tokens, updateSettings, isSaving } = useAccessibility();

  return (
    <ScrollView
      style={{ backgroundColor: tokens.background }}
      contentContainerStyle={{ padding: tokens.spacing * 3, gap: tokens.spacing * 2 }}
    >
      <Text style={{ fontSize: tokens.fontSize * 1.5, fontWeight: "700", color: tokens.text }}>
        Painel de Personalização
      </Text>

      <Section title="Tamanho da fonte" tokens={tokens}>
        {FONT_SCALES.map((scale) => (
          <OptionButton
            key={scale}
            label={FONT_SCALE_LABELS[scale]}
            selected={settings.fontScale === scale}
            tokens={tokens}
            onPress={() => updateSettings({ fontScale: scale })}
          />
        ))}
      </Section>

      <Section title="Nível de contraste" tokens={tokens}>
        {CONTRAST_LEVELS.map((level) => (
          <OptionButton
            key={level}
            label={CONTRAST_LABELS[level]}
            selected={settings.contrastLevel === level}
            tokens={tokens}
            onPress={() => updateSettings({ contrastLevel: level })}
          />
        ))}
      </Section>

      <Section title="Espaçamento entre elementos" tokens={tokens}>
        {SPACING_SCALES.map((scale) => (
          <OptionButton
            key={scale}
            label={SPACING_LABELS[scale]}
            selected={settings.spacingScale === scale}
            tokens={tokens}
            onPress={() => updateSettings({ spacingScale: scale })}
          />
        ))}
      </Section>

      <OptionButton
        label={`Feedback visual reforçado: ${settings.reinforcedFeedback ? "ativado" : "desativado"}`}
        selected={settings.reinforcedFeedback}
        tokens={tokens}
        onPress={() => updateSettings({ reinforcedFeedback: !settings.reinforcedFeedback })}
      />

      {isSaving && (
        <View style={[styles.banner, { backgroundColor: "#e6f4ea" }]}>
          <Text style={{ color: "#1e7a34", fontSize: tokens.fontSize }}>Salvando suas preferências...</Text>
        </View>
      )}
    </ScrollView>
  );
}

function Section({
  title,
  tokens,
  children,
}: {
  title: string;
  tokens: Tokens;
  children: ReactNode;
}) {
  return (
    <View style={{ gap: tokens.spacing }}>
      <Text style={{ fontSize: tokens.fontSize * 1.15, fontWeight: "600", color: tokens.text }}>{title}</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: tokens.spacing }}>{children}</View>
    </View>
  );
}

function OptionButton({
  label,
  selected,
  tokens,
  onPress,
}: {
  label: string;
  selected: boolean;
  tokens: Tokens;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={{
        minHeight: tokens.minTouchTarget,
        minWidth: tokens.minTouchTarget,
        paddingHorizontal: tokens.spacing * 2,
        paddingVertical: tokens.spacing,
        borderRadius: 8,
        borderWidth: 2,
        borderColor: tokens.border,
        backgroundColor: selected ? tokens.primary : "transparent",
        justifyContent: "center",
        alignItems: "center",
      }}
    >
      <Text style={{ fontSize: tokens.fontSize, color: selected ? tokens.primaryText : tokens.text }}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  banner: {
    padding: 16,
    borderRadius: 8,
  },
});
