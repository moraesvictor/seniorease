"use client";

import { CONTRAST_LEVELS, FONT_SCALES, INTERFACE_MODES, SPACING_SCALES } from "@seniorease/domain";
import { CONTRAST_LABELS, FONT_SCALE_LABELS, INTERFACE_MODE_LABELS, SPACING_LABELS } from "@/accessibility/labels";
import { useAccessibility } from "@/accessibility/use-accessibility";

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

  const interfaceModeOptions: DashboardOption[] = INTERFACE_MODES.map((mode) => ({
    key: mode,
    label: INTERFACE_MODE_LABELS[mode],
    selected: settings.interfaceMode === mode,
    onSelect: () => updateSettings({ interfaceMode: mode }),
  }));

  const reinforcedFeedback = {
    key: "reinforcedFeedback",
    active: settings.reinforcedFeedback,
    label: `Feedback visual reforçado: ${settings.reinforcedFeedback ? "ativado" : "desativado"}`,
    onToggle: () => updateSettings({ reinforcedFeedback: !settings.reinforcedFeedback }),
  };

  const requireExtraConfirmation = {
    key: "requireExtraConfirmation",
    active: settings.requireExtraConfirmation,
    label: `Confirmação extra antes de ações críticas: ${settings.requireExtraConfirmation ? "ativada" : "desativada"}`,
    onToggle: () => updateSettings({ requireExtraConfirmation: !settings.requireExtraConfirmation }),
  };

  const reducedMotion = {
    key: "reducedMotion",
    active: settings.reducedMotion,
    label: `Reduzir animações: ${settings.reducedMotion ? "ativado" : "desativado"}`,
    onToggle: () => updateSettings({ reducedMotion: !settings.reducedMotion }),
  };

  return {
    isSaving,
    fontOptions,
    contrastOptions,
    spacingOptions,
    interfaceModeOptions,
    reinforcedFeedback,
    requireExtraConfirmation,
    reducedMotion,
  };
}
