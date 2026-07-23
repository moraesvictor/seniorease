"use client";

import { GetUserProfile, UpdateReminderPreferences, type UserProfile } from "@seniorease/domain";
import { useEffect, useState } from "react";
import { useAccessibility } from "@/accessibility/use-accessibility";
import { FeedbackBanner } from "@/components/feedback-banner";
import { HttpProfileRepository } from "@/lib/http-profile-repository";

export default function ProfilePage() {
  const { settings } = useAccessibility();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    const token = window.localStorage.getItem("seniorease:token");
    if (!token) return;
    new GetUserProfile(new HttpProfileRepository(token)).execute("me").then(setProfile);
  }, []);

  async function toggleReminder(key: keyof UserProfile["reminderPreferences"]) {
    const token = window.localStorage.getItem("seniorease:token");
    if (!token || !profile) return;

    const next = { ...profile.reminderPreferences, [key]: !profile.reminderPreferences[key] };
    setIsSaving(true);
    try {
      const updated = await new UpdateReminderPreferences(new HttpProfileRepository(token)).execute("me", next);
      setProfile(updated);
      setFeedback("Preferências de lembrete salvas.");
    } finally {
      setIsSaving(false);
    }
  }

  if (!profile) return <p style={{ padding: 24 }}>Carregando perfil...</p>;

  return (
    <main style={{ padding: "calc(var(--base-spacing) * var(--spacing-scale) * 3)", maxWidth: 720, margin: "0 auto" }}>
      <h1>Meu Perfil</h1>

      {feedback && (
        <FeedbackBanner message={feedback} reinforced={settings.reinforcedFeedback} onDismiss={() => setFeedback(null)} />
      )}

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
        <button type="button" disabled={isSaving} onClick={() => toggleReminder("enabled")}>
          Lembretes: {profile.reminderPreferences.enabled ? "ativados" : "desativados"}
        </button>
        <button type="button" disabled={isSaving} onClick={() => toggleReminder("dailySummary")}>
          Resumo diário de atividades: {profile.reminderPreferences.dailySummary ? "ativado" : "desativado"}
        </button>
        <button type="button" disabled={isSaving} onClick={() => toggleReminder("beforeEachStep")}>
          Avisar antes de cada etapa: {profile.reminderPreferences.beforeEachStep ? "ativado" : "desativado"}
        </button>
      </div>
    </main>
  );
}
