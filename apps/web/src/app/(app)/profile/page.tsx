"use client";

import { FeedbackBanner } from "@/components/feedback-banner";
import { Button } from "@/components/ui/Button";
import { PageContainer } from "@/components/ui/PageContainer";
import { useProfile } from "@/modules/profile/use-profile";

export default function ProfilePage() {
  const { profile, feedback, dismissFeedback, reinforcedFeedback, isSaving, toggleReminder } = useProfile();

  if (!profile) return <p style={{ padding: 24 }}>Carregando perfil...</p>;

  return (
    <PageContainer>
      <h1>Meu Perfil</h1>

      {feedback && <FeedbackBanner message={feedback} reinforced={reinforcedFeedback} onDismiss={dismissFeedback} />}

      <p>
        <strong>Nome:</strong> {profile.name}
      </p>
      <p>
        <strong>Email:</strong> {profile.email}
      </p>

      <h2>Preferências de acessibilidade</h2>
      <ul>
        <li>Tamanho da fonte: {profile.accessibilitySettings.fontScale}</li>
        <li>Contraste: {profile.accessibilitySettings.contrastLevel}</li>
        <li>Modo: {profile.accessibilitySettings.interfaceMode}</li>
        <li>Confirmação extra: {profile.accessibilitySettings.requireExtraConfirmation ? "sim" : "não"}</li>
      </ul>
      <p>Para ajustar isso, vá até o Painel.</p>

      <h2>Lembretes e notificações</h2>
      <div style={{ display: "flex", flexDirection: "column", gap: 8, alignItems: "flex-start" }}>
        <Button pressed={profile.reminderPreferences.enabled} disabled={isSaving} onClick={() => toggleReminder("enabled")}>
          Lembretes: {profile.reminderPreferences.enabled ? "ativados" : "desativados"}
        </Button>
        <Button
          pressed={profile.reminderPreferences.dailySummary}
          disabled={isSaving}
          onClick={() => toggleReminder("dailySummary")}
        >
          Resumo diário de atividades: {profile.reminderPreferences.dailySummary ? "ativado" : "desativado"}
        </Button>
        <Button
          pressed={profile.reminderPreferences.beforeEachStep}
          disabled={isSaving}
          onClick={() => toggleReminder("beforeEachStep")}
        >
          Avisar antes de cada etapa: {profile.reminderPreferences.beforeEachStep ? "ativado" : "desativado"}
        </Button>
      </div>
    </PageContainer>
  );
}
