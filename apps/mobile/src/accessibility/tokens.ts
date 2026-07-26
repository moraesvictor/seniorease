import type { AccessibilitySettings } from "@seniorease/domain";

/** Espelha as mesmas escalas de apps/web/src/app/globals.css, para manter coerência visual entre plataformas. */
export const FONT_SCALE_MULTIPLIER: Record<AccessibilitySettings["fontScale"], number> = {
  small: 1,
  medium: 1.25,
  large: 1.5,
  "extra-large": 2,
};

export const SPACING_SCALE_MULTIPLIER: Record<AccessibilitySettings["spacingScale"], number> = {
  comfortable: 1,
  relaxed: 1.25,
  spacious: 1.5,
};

export const CONTRAST_PALETTE: Record<
  AccessibilitySettings["contrastLevel"],
  { background: string; text: string; primary: string; primaryText: string; border: string; danger: string; dangerText: string }
> = {
  normal: {
    background: "#ffffff",
    text: "#1a1a1a",
    primary: "#0b5fff",
    primaryText: "#ffffff",
    border: "#d0d0d0",
    danger: "#b00020",
    dangerText: "#ffffff",
  },
  high: {
    background: "#000000",
    text: "#ffffff",
    primary: "#ffd60a",
    primaryText: "#000000",
    border: "#ffffff",
    danger: "#b00020",
    dangerText: "#ffffff",
  },
  maximum: {
    background: "#000000",
    text: "#ffffff",
    primary: "#ffffff",
    primaryText: "#000000",
    border: "#ffffff",
    danger: "#b00020",
    dangerText: "#ffffff",
  },
};

export const BASE_FONT_SIZE = 16;
export const BASE_SPACING = 8;
export const MIN_TOUCH_TARGET = 48;

export function computeTokens(settings: AccessibilitySettings) {
  const palette = CONTRAST_PALETTE[settings.contrastLevel];
  return {
    fontSize: BASE_FONT_SIZE * FONT_SCALE_MULTIPLIER[settings.fontScale],
    spacing: BASE_SPACING * SPACING_SCALE_MULTIPLIER[settings.spacingScale],
    minTouchTarget: settings.interfaceMode === "advanced" ? MIN_TOUCH_TARGET : MIN_TOUCH_TARGET + 8,
    ...palette,
  };
}
