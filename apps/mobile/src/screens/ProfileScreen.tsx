import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants from "expo-constants";
import { GetUserProfile, type UserProfile } from "@seniorease/domain";
import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { useAccessibility } from "../accessibility/useAccessibility";
import { HttpProfileRepository } from "../lib/http-profile-repository";

export function ProfileScreen() {
  const { tokens } = useAccessibility();
  const [profile, setProfile] = useState<UserProfile | null>(null);

  useEffect(() => {
    AsyncStorage.getItem("seniorease:token").then((token) => {
      if (!token) return;
      const useCase = new GetUserProfile(new HttpProfileRepository(token));
      useCase.execute("me").then(setProfile);
    });
  }, []);

  return (
    <View style={{ flex: 1, backgroundColor: tokens.background, padding: tokens.spacing * 3, gap: tokens.spacing }}>
      <Text style={{ fontSize: tokens.fontSize * 1.5, fontWeight: "700", color: tokens.text }}>Meu Perfil</Text>

      {!profile && <Text style={{ color: tokens.text, fontSize: tokens.fontSize }}>Carregando perfil...</Text>}
      {profile && (
        <>
          <Text style={{ color: tokens.text, fontSize: tokens.fontSize }}>Nome: {profile.name}</Text>
          <Text style={{ color: tokens.text, fontSize: tokens.fontSize }}>Email: {profile.email}</Text>
          <Text style={{ color: tokens.text, fontSize: tokens.fontSize }}>
            Fonte: {profile.accessibilitySettings.fontScale} · Contraste: {profile.accessibilitySettings.contrastLevel}
          </Text>
        </>
      )}

      {/* Número da build — usado no vídeo para provar que o instalável veio do pipeline de CD (EAS Build). */}
      <Text style={{ color: tokens.text, fontSize: tokens.fontSize * 0.8, opacity: 0.7 }}>
        Versão {Constants.expoConfig?.version} · Build {Constants.expoConfig?.extra?.eas?.projectId ? "EAS" : "dev"}
      </Text>
    </View>
  );
}
