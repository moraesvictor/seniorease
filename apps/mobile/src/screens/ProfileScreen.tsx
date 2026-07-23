import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants from "expo-constants";
import { GetUserProfile, UpdateReminderPreferences, type UserProfile } from "@seniorease/domain";
import { useEffect, useState } from "react";
import { Pressable, ScrollView, Text } from "react-native";
import { useAccessibility } from "../accessibility/useAccessibility";
import { FeedbackBanner } from "../components/FeedbackBanner";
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

  const toggleStyle = {
    minHeight: tokens.minTouchTarget,
    borderWidth: 2,
    borderColor: tokens.border,
    borderRadius: 8,
    justifyContent: "center" as const,
    paddingHorizontal: 16,
  };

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
              <Pressable accessibilityRole="button" disabled={isSaving} onPress={() => toggleReminder("enabled")} style={toggleStyle}>
                <Text style={{ color: tokens.text, fontSize: tokens.fontSize }}>
                  Lembretes: {profile.reminderPreferences.enabled ? "ativados" : "desativados"}
                </Text>
              </Pressable>
              <Pressable accessibilityRole="button" disabled={isSaving} onPress={() => toggleReminder("dailySummary")} style={toggleStyle}>
                <Text style={{ color: tokens.text, fontSize: tokens.fontSize }}>
                  Resumo diário: {profile.reminderPreferences.dailySummary ? "ativado" : "desativado"}
                </Text>
              </Pressable>
              <Pressable accessibilityRole="button" disabled={isSaving} onPress={() => toggleReminder("beforeEachStep")} style={toggleStyle}>
                <Text style={{ color: tokens.text, fontSize: tokens.fontSize }}>
                  Avisar antes de cada etapa: {profile.reminderPreferences.beforeEachStep ? "ativado" : "desativado"}
                </Text>
              </Pressable>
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
