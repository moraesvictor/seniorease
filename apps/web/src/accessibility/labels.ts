import type { AccessibilitySettings } from "@seniorease/domain";

export const FONT_SCALE_LABELS: Record<AccessibilitySettings["fontScale"], string> = {
  small: "Pequeno",
  medium: "Médio",
  large: "Grande",
  "extra-large": "Muito grande",
};

export const CONTRAST_LABELS: Record<AccessibilitySettings["contrastLevel"], string> = {
  normal: "Normal",
  high: "Alto",
  maximum: "Máximo",
};

export const SPACING_LABELS: Record<AccessibilitySettings["spacingScale"], string> = {
  comfortable: "Confortável",
  relaxed: "Relaxado",
  spacious: "Espaçoso",
};

export const INTERFACE_MODE_LABELS: Record<AccessibilitySettings["interfaceMode"], string> = {
  basic: "Modo básico",
  advanced: "Modo avançado",
};
