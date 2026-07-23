"use client";

import { CONTRAST_LEVELS, FONT_SCALES, SPACING_SCALES, type AccessibilitySettings } from "@seniorease/domain";
import { useAccessibility } from "../../accessibility/use-accessibility";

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

export default function DashboardPage() {
  const { settings, updateSettings, isSaving } = useAccessibility();

  return (
    <main style={{ padding: "calc(var(--base-spacing) * var(--spacing-scale) * 3)", maxWidth: 720, margin: "0 auto" }}>
      <h1>Painel de Personalização</h1>
      <p>Ajuste a experiência do jeito que for mais confortável para você. As mudanças são aplicadas na hora.</p>

      <section aria-labelledby="font-size-heading">
        <h2 id="font-size-heading">Tamanho da fonte</h2>
        <div role="radiogroup" aria-labelledby="font-size-heading" style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {FONT_SCALES.map((scale) => (
            <button
              key={scale}
              type="button"
              aria-pressed={settings.fontScale === scale}
              onClick={() => updateSettings({ fontScale: scale })}
            >
              {FONT_SCALE_LABELS[scale]}
            </button>
          ))}
        </div>
      </section>

      <section aria-labelledby="contrast-heading">
        <h2 id="contrast-heading">Nível de contraste</h2>
        <div role="radiogroup" aria-labelledby="contrast-heading" style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {CONTRAST_LEVELS.map((level) => (
            <button
              key={level}
              type="button"
              aria-pressed={settings.contrastLevel === level}
              onClick={() => updateSettings({ contrastLevel: level })}
            >
              {CONTRAST_LABELS[level]}
            </button>
          ))}
        </div>
      </section>

      <section aria-labelledby="spacing-heading">
        <h2 id="spacing-heading">Espaçamento entre elementos</h2>
        <div role="radiogroup" aria-labelledby="spacing-heading" style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {SPACING_SCALES.map((scale) => (
            <button
              key={scale}
              type="button"
              aria-pressed={settings.spacingScale === scale}
              onClick={() => updateSettings({ spacingScale: scale })}
            >
              {SPACING_LABELS[scale]}
            </button>
          ))}
        </div>
      </section>

      <section aria-labelledby="mode-heading">
        <h2 id="mode-heading">Modo de navegação</h2>
        <button
          type="button"
          aria-pressed={settings.interfaceMode === "advanced"}
          onClick={() => updateSettings({ interfaceMode: settings.interfaceMode === "basic" ? "advanced" : "basic" })}
        >
          {settings.interfaceMode === "basic" ? "Modo básico (ativado)" : "Modo avançado (ativado)"}
        </button>
      </section>

      <section aria-labelledby="feedback-heading">
        <h2 id="feedback-heading">Feedback e confirmações</h2>
        <button
          type="button"
          aria-pressed={settings.reinforcedFeedback}
          onClick={() => updateSettings({ reinforcedFeedback: !settings.reinforcedFeedback })}
        >
          Feedback visual reforçado: {settings.reinforcedFeedback ? "ativado" : "desativado"}
        </button>
        <button
          type="button"
          aria-pressed={settings.requireExtraConfirmation}
          onClick={() => updateSettings({ requireExtraConfirmation: !settings.requireExtraConfirmation })}
        >
          Confirmação extra antes de ações críticas: {settings.requireExtraConfirmation ? "ativada" : "desativada"}
        </button>
      </section>

      {isSaving && (
        <p className="feedback-banner" role="status">
          Salvando suas preferências...
        </p>
      )}
    </main>
  );
}
