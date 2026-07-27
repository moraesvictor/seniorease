"use client";

import { Button } from "@/components/ui/Button";
import { PageContainer } from "@/components/ui/PageContainer";
import { useDashboard } from "@/modules/dashboard/use-dashboard";

export default function DashboardPage() {
  const {
    isSaving,
    fontOptions,
    contrastOptions,
    spacingOptions,
    interfaceMode,
    reinforcedFeedback,
    requireExtraConfirmation,
    reducedMotion,
  } = useDashboard();

  return (
    <PageContainer>
      <h1>Painel de Personalização</h1>
      <p>Ajuste a experiência do jeito que for mais confortável para você. As mudanças são aplicadas na hora.</p>

      <section aria-labelledby="font-size-heading">
        <h2 id="font-size-heading">Tamanho da fonte</h2>
        <div role="radiogroup" aria-labelledby="font-size-heading" style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {fontOptions.map((option) => (
            <Button key={option.key} pressed={option.selected} onClick={option.onSelect}>
              {option.label}
            </Button>
          ))}
        </div>
      </section>

      <section aria-labelledby="contrast-heading">
        <h2 id="contrast-heading">Nível de contraste</h2>
        <div role="radiogroup" aria-labelledby="contrast-heading" style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {contrastOptions.map((option) => (
            <Button key={option.key} pressed={option.selected} onClick={option.onSelect}>
              {option.label}
            </Button>
          ))}
        </div>
      </section>

      <section aria-labelledby="spacing-heading">
        <h2 id="spacing-heading">Espaçamento entre elementos</h2>
        <div role="radiogroup" aria-labelledby="spacing-heading" style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {spacingOptions.map((option) => (
            <Button key={option.key} pressed={option.selected} onClick={option.onSelect}>
              {option.label}
            </Button>
          ))}
        </div>
      </section>

      <section aria-labelledby="mode-heading">
        <h2 id="mode-heading">Modo de navegação</h2>
        <Button pressed={interfaceMode.isAdvanced} onClick={interfaceMode.onToggle}>
          {interfaceMode.label}
        </Button>
      </section>

      <section aria-labelledby="feedback-heading">
        <h2 id="feedback-heading">Feedback e confirmações</h2>
        <Button pressed={reinforcedFeedback.active} onClick={reinforcedFeedback.onToggle}>
          {reinforcedFeedback.label}
        </Button>
        <Button pressed={requireExtraConfirmation.active} onClick={requireExtraConfirmation.onToggle}>
          {requireExtraConfirmation.label}
        </Button>
        <Button pressed={reducedMotion.active} onClick={reducedMotion.onToggle}>
          {reducedMotion.label}
        </Button>
      </section>

      {isSaving && (
        <p className="feedback-banner" role="status">
          Salvando suas preferências...
        </p>
      )}
    </PageContainer>
  );
}
