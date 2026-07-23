/**
 * Preferências de acessibilidade de um usuário — usadas tanto pelo Painel de
 * Personalização (edição em tempo real) quanto pelo Perfil (persistência).
 * Ver docs/ACCESSIBILITY.md para o racional de cada campo.
 */

export const FONT_SCALES = ["small", "medium", "large", "extra-large"] as const;
export type FontScale = (typeof FONT_SCALES)[number];

export const CONTRAST_LEVELS = ["normal", "high", "maximum"] as const;
export type ContrastLevel = (typeof CONTRAST_LEVELS)[number];

export const SPACING_SCALES = ["comfortable", "relaxed", "spacious"] as const;
export type SpacingScale = (typeof SPACING_SCALES)[number];

export const INTERFACE_MODES = ["basic", "advanced"] as const;
export type InterfaceMode = (typeof INTERFACE_MODES)[number];

export interface AccessibilitySettings {
  fontScale: FontScale;
  contrastLevel: ContrastLevel;
  spacingScale: SpacingScale;
  interfaceMode: InterfaceMode;
  reinforcedFeedback: boolean;
  requireExtraConfirmation: boolean;
  reducedMotion: boolean;
}

export const DEFAULT_ACCESSIBILITY_SETTINGS: AccessibilitySettings = {
  fontScale: "medium",
  contrastLevel: "normal",
  spacingScale: "comfortable",
  interfaceMode: "basic",
  reinforcedFeedback: false,
  requireExtraConfirmation: true,
  reducedMotion: false,
};

export function isValidAccessibilitySettings(
  value: Partial<AccessibilitySettings>,
): value is AccessibilitySettings {
  return (
    (value.fontScale === undefined || FONT_SCALES.includes(value.fontScale)) &&
    (value.contrastLevel === undefined || CONTRAST_LEVELS.includes(value.contrastLevel)) &&
    (value.spacingScale === undefined || SPACING_SCALES.includes(value.spacingScale)) &&
    (value.interfaceMode === undefined || INTERFACE_MODES.includes(value.interfaceMode))
  );
}
