import { CONTRAST_LEVELS, FONT_SCALES, SPACING_SCALES, type AccessibilitySettings } from "@seniorease/domain";
import type { ReactNode } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { useAccessibility } from "../accessibility/useAccessibility";
import type { computeTokens } from "../accessibility/tokens";
import { Button } from "../components/ui/Button";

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
          <Button key={scale} pressed={settings.fontScale === scale} onPress={() => updateSettings({ fontScale: scale })}>
            {FONT_SCALE_LABELS[scale]}
          </Button>
        ))}
      </Section>

      <Section title="Nível de contraste" tokens={tokens}>
        {CONTRAST_LEVELS.map((level) => (
          <Button
            key={level}
            pressed={settings.contrastLevel === level}
            onPress={() => updateSettings({ contrastLevel: level })}
          >
            {CONTRAST_LABELS[level]}
          </Button>
        ))}
      </Section>

      <Section title="Espaçamento entre elementos" tokens={tokens}>
        {SPACING_SCALES.map((scale) => (
          <Button
            key={scale}
            pressed={settings.spacingScale === scale}
            onPress={() => updateSettings({ spacingScale: scale })}
          >
            {SPACING_LABELS[scale]}
          </Button>
        ))}
      </Section>

      <Button
        pressed={settings.interfaceMode === "advanced"}
        onPress={() => updateSettings({ interfaceMode: settings.interfaceMode === "basic" ? "advanced" : "basic" })}
      >
        {settings.interfaceMode === "basic" ? "Modo básico (ativado)" : "Modo avançado (ativado)"}
      </Button>

      <Button
        pressed={settings.reinforcedFeedback}
        onPress={() => updateSettings({ reinforcedFeedback: !settings.reinforcedFeedback })}
      >
        Feedback visual reforçado: {settings.reinforcedFeedback ? "ativado" : "desativado"}
      </Button>

      <Button
        pressed={settings.requireExtraConfirmation}
        onPress={() => updateSettings({ requireExtraConfirmation: !settings.requireExtraConfirmation })}
      >
        Confirmação extra antes de ações críticas: {settings.requireExtraConfirmation ? "ativada" : "desativada"}
      </Button>

      <Button pressed={settings.reducedMotion} onPress={() => updateSettings({ reducedMotion: !settings.reducedMotion })}>
        Reduzir animações: {settings.reducedMotion ? "ativado" : "desativado"}
      </Button>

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

const styles = StyleSheet.create({
  banner: {
    padding: 16,
    borderRadius: 8,
  },
});
