"use client";

import { CONTRAST_LEVELS, FONT_SCALES, SPACING_SCALES, type AccessibilitySettings } from "@seniorease/domain";
import { useAccessibility } from "@/accessibility/use-accessibility";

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

export interface DashboardOption {
  key: string;
  label: string;
  selected: boolean;
  onSelect: () => void;
}

/** Lógica do Painel de Personalização: converte os tokens de acessibilidade em opções prontas para renderizar, sem a tela precisar conhecer os enums do domínio. */
export function useDashboard() {
  const { settings, updateSettings, isSaving } = useAccessibility();

  const fontOptions: DashboardOption[] = FONT_SCALES.map((scale) => ({
    key: scale,
    label: FONT_SCALE_LABELS[scale],
    selected: settings.fontScale === scale,
    onSelect: () => updateSettings({ fontScale: scale }),
  }));

  const contrastOptions: DashboardOption[] = CONTRAST_LEVELS.map((level) => ({
    key: level,
    label: CONTRAST_LABELS[level],
    selected: settings.contrastLevel === level,
    onSelect: () => updateSettings({ contrastLevel: level }),
  }));

  const spacingOptions: DashboardOption[] = SPACING_SCALES.map((scale) => ({
    key: scale,
    label: SPACING_LABELS[scale],
    selected: settings.spacingScale === scale,
    onSelect: () => updateSettings({ spacingScale: scale }),
  }));

  const interfaceMode = {
    isAdvanced: settings.interfaceMode === "advanced",
    label: settings.interfaceMode === "basic" ? "Modo básico (ativado)" : "Modo avançado (ativado)",
    onToggle: () => updateSettings({ interfaceMode: settings.interfaceMode === "basic" ? "advanced" : "basic" }),
  };

  const reinforcedFeedback = {
    active: settings.reinforcedFeedback,
    label: `Feedback visual reforçado: ${settings.reinforcedFeedback ? "ativado" : "desativado"}`,
    onToggle: () => updateSettings({ reinforcedFeedback: !settings.reinforcedFeedback }),
  };

  const requireExtraConfirmation = {
    active: settings.requireExtraConfirmation,
    label: `Confirmação extra antes de ações críticas: ${settings.requireExtraConfirmation ? "ativada" : "desativada"}`,
    onToggle: () => updateSettings({ requireExtraConfirmation: !settings.requireExtraConfirmation }),
  };

  const reducedMotion = {
    active: settings.reducedMotion,
    label: `Reduzir animações: ${settings.reducedMotion ? "ativado" : "desativado"}`,
    onToggle: () => updateSettings({ reducedMotion: !settings.reducedMotion }),
  };

  return {
    isSaving,
    fontOptions,
    contrastOptions,
    spacingOptions,
    interfaceMode,
    reinforcedFeedback,
    requireExtraConfirmation,
    reducedMotion,
  };
}
