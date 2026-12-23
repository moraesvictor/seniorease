"use client";

import { CONTRAST_LABELS, FONT_SCALE_LABELS, INTERFACE_MODE_LABELS } from "@/accessibility/labels";
import { FeedbackBanner } from "@/components/feedback-banner";
import { Card } from "@/components/ui/Card";
import { PageContainer } from "@/components/ui/PageContainer";
import { ButtonLink } from "@/components/ui/ButtonLink";
import { ToggleButton } from "@/components/ui/ToggleButton";
import { useProfile } from "@/modules/profile/use-profile";

export default function ProfilePage() {
  const { profile, feedback, dismissFeedback, reinforcedFeedback, isSaving, toggleReminder } = useProfile();

  if (!profile) {
    return (
      <PageContainer>
        <p role="status">Carregando perfil...</p>
      </PageContainer>
    );
  }

  const { accessibilitySettings, reminderPreferences } = profile;

  return (
    <PageContainer>
      <h1>Meu Perfil</h1>

      {feedback && <FeedbackBanner message={feedback} reinforced={reinforcedFeedback} onDismiss={dismissFeedback} />}

      <Card as="section" aria-label="Dados da conta">
        <dl className="se-details">
          <div>
            <dt>Nome</dt>
            <dd>{profile.name}</dd>
          </div>
          <div>
            <dt>Email</dt>
            <dd>{profile.email}</dd>
          </div>
        </dl>
      </Card>

      <Card as="section" className="se-section" aria-labelledby="preferences-heading">
        <h2 id="preferences-heading">Preferências de acessibilidade</h2>
        <dl className="se-details">
          <div>
            <dt>Tamanho da fonte</dt>
            <dd>{FONT_SCALE_LABELS[accessibilitySettings.fontScale]}</dd>
          </div>
          <div>
            <dt>Contraste</dt>
            <dd>{CONTRAST_LABELS[accessibilitySettings.contrastLevel]}</dd>
          </div>
          <div>
            <dt>Modo</dt>
            <dd>{INTERFACE_MODE_LABELS[accessibilitySettings.interfaceMode]}</dd>
          </div>
          <div>
            <dt>Confirmação extra</dt>
            <dd>{accessibilitySettings.requireExtraConfirmation ? "Sim" : "Não"}</dd>
          </div>
        </dl>
        <p className="se-muted">Para ajustar isso, vá até o Painel.</p>
      </Card>

      <Card as="section" className="se-section" aria-labelledby="reminders-heading">
        <h2 id="reminders-heading">Lembretes e notificações</h2>
        <div className="se-stack">
          <ToggleButton pressed={reminderPreferences.enabled} disabled={isSaving} onClick={() => toggleReminder("enabled")}>
            Lembretes: {reminderPreferences.enabled ? "ativados" : "desativados"}
          </ToggleButton>
          <ToggleButton
            pressed={reminderPreferences.dailySummary}
            disabled={isSaving}
            onClick={() => toggleReminder("dailySummary")}
          >
            Resumo diário de atividades: {reminderPreferences.dailySummary ? "ativado" : "desativado"}
          </ToggleButton>
          <ToggleButton
            pressed={reminderPreferences.beforeEachStep}
            disabled={isSaving}
            onClick={() => toggleReminder("beforeEachStep")}
          >
            Avisar antes de cada etapa: {reminderPreferences.beforeEachStep ? "ativado" : "desativado"}
          </ToggleButton>
        </div>
      </Card>

      <section className="se-section se-apart" aria-labelledby="delete-heading">
        <h2 id="delete-heading">Excluir minha conta</h2>
        <p>Apaga seu acesso ao SeniorEase. A próxima tela explica antes de excluir.</p>
        <div className="se-actions">
          <ButtonLink href="/profile/delete" className="se-button-danger-quiet">
            Excluir minha conta
          </ButtonLink>
        </div>
      </section>
    </PageContainer>
  );
}
