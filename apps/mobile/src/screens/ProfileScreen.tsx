import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants from "expo-constants";
import { GetUserProfile, UpdateReminderPreferences, type UserProfile } from "@seniorease/domain";
import { useEffect, useState } from "react";
import { ScrollView, Text } from "react-native";
import { useAccessibility } from "../accessibility/useAccessibility";
import { FeedbackBanner } from "../components/FeedbackBanner";
import { Button } from "../components/ui/Button";
import { HttpProfileRepository } from "../lib/http-profile-repository";

export function ProfileScreen() {
  const { tokens, settings } = useAccessibility();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem("seniorease:token").then((token) => {
      if (!token) return;
      new GetUserProfile(new HttpProfileRepository(token)).execute("me").then(setProfile);
    });
  }, []);

  async function toggleReminder(key: keyof UserProfile["reminderPreferences"]) {
    const token = await AsyncStorage.getItem("seniorease:token");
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

  return (
    <ScrollView
      style={{ backgroundColor: tokens.background }}
      contentContainerStyle={{ padding: tokens.spacing * 3, gap: tokens.spacing }}
    >
      <Text style={{ fontSize: tokens.fontSize * 1.5, fontWeight: "700", color: tokens.text }}>Meu Perfil</Text>

      {feedback && (
        <FeedbackBanner
          message={feedback}
          reinforced={settings.reinforcedFeedback}
          reducedMotion={settings.reducedMotion}
          tokens={tokens}
          onDismiss={() => setFeedback(null)}
        />
      )}

      {!profile && <Text style={{ color: tokens.text, fontSize: tokens.fontSize }}>Carregando perfil...</Text>}

      {profile && (
        <>
          <Text style={{ color: tokens.text, fontSize: tokens.fontSize }}>Nome: {profile.name}</Text>
          <Text style={{ color: tokens.text, fontSize: tokens.fontSize }}>Email: {profile.email}</Text>
          <Text style={{ color: tokens.text, fontSize: tokens.fontSize }}>
            Fonte: {profile.accessibilitySettings.fontScale} · Contraste: {profile.accessibilitySettings.contrastLevel}
          </Text>
          <Text style={{ color: tokens.text, fontSize: tokens.fontSize }}>Para ajustar isso, vá até o Painel.</Text>

          {settings.interfaceMode === "basic" && (
            <Text style={{ color: tokens.text, fontSize: tokens.fontSize, opacity: 0.7, marginTop: tokens.spacing }}>
              Ative o modo avançado no Painel para configurar lembretes detalhados.
            </Text>
          )}

          {settings.interfaceMode === "advanced" && (
            <>
              <Text style={{ fontSize: tokens.fontSize * 1.15, fontWeight: "600", color: tokens.text, marginTop: tokens.spacing }}>
                Lembretes e notificações
              </Text>
              <Button
                pressed={profile.reminderPreferences.enabled}
                disabled={isSaving}
                onPress={() => toggleReminder("enabled")}
              >
                Lembretes: {profile.reminderPreferences.enabled ? "ativados" : "desativados"}
              </Button>
              <Button
                pressed={profile.reminderPreferences.dailySummary}
                disabled={isSaving}
                onPress={() => toggleReminder("dailySummary")}
              >
                Resumo diário: {profile.reminderPreferences.dailySummary ? "ativado" : "desativado"}
              </Button>
              <Button
                pressed={profile.reminderPreferences.beforeEachStep}
                disabled={isSaving}
                onPress={() => toggleReminder("beforeEachStep")}
              >
                Avisar antes de cada etapa: {profile.reminderPreferences.beforeEachStep ? "ativado" : "desativado"}
              </Button>
            </>
          )}
        </>
      )}

      {/* Número da build — usado no vídeo para provar que o instalável veio do pipeline de CD (EAS Build). */}
      <Text style={{ color: tokens.text, fontSize: tokens.fontSize * 0.8, opacity: 0.7, marginTop: tokens.spacing * 2 }}>
        Versão {Constants.expoConfig?.version} · Build {Constants.expoConfig?.extra?.eas?.projectId ? "EAS" : "dev"}
      </Text>
    </ScrollView>
  );
}
