import AsyncStorage from "@react-native-async-storage/async-storage";
import { useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { apiFetch } from "../lib/api-client";
import { useAccessibility } from "../accessibility/useAccessibility";

export function LoginScreen({
  onLoggedIn,
  onGoToRegister,
}: {
  onLoggedIn: () => void;
  onGoToRegister: () => void;
}) {
  const { tokens } = useAccessibility();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit() {
    setError(null);
    setIsSubmitting(true);
    try {
      const { accessToken } = await apiFetch<{ accessToken: string }>("/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      await AsyncStorage.setItem("seniorease:token", accessToken);
      onLoggedIn();
    } catch {
      setError("Não foi possível entrar. Verifique seu email e senha e tente novamente.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <View style={{ flex: 1, backgroundColor: tokens.background, padding: tokens.spacing * 3, gap: tokens.spacing * 2 }}>
      <Text style={{ fontSize: tokens.fontSize * 1.5, fontWeight: "700", color: tokens.text }}>
        Entrar no SeniorEase
      </Text>

      <TextInput
        accessibilityLabel="Email"
        placeholder="Email"
        autoCapitalize="none"
        keyboardType="email-address"
        value={email}
        onChangeText={setEmail}
        style={{
          minHeight: tokens.minTouchTarget,
          borderWidth: 2,
          borderColor: tokens.border,
          borderRadius: 8,
          paddingHorizontal: tokens.spacing * 2,
          fontSize: tokens.fontSize,
          color: tokens.text,
        }}
      />
      <TextInput
        accessibilityLabel="Senha"
        placeholder="Senha"
        secureTextEntry
        value={password}
        onChangeText={setPassword}
        style={{
          minHeight: tokens.minTouchTarget,
          borderWidth: 2,
          borderColor: tokens.border,
          borderRadius: 8,
          paddingHorizontal: tokens.spacing * 2,
          fontSize: tokens.fontSize,
          color: tokens.text,
        }}
      />

      {error && (
        <Text accessibilityRole="alert" style={{ color: "#b00020", fontSize: tokens.fontSize }}>
          {error}
        </Text>
      )}

      <Pressable
        accessibilityRole="button"
        onPress={handleSubmit}
        disabled={isSubmitting}
        style={{
          minHeight: tokens.minTouchTarget,
          backgroundColor: tokens.primary,
          borderRadius: 8,
          justifyContent: "center",
          alignItems: "center",
        }}
      >
        <Text style={{ color: tokens.primaryText, fontSize: tokens.fontSize, fontWeight: "600" }}>
          {isSubmitting ? "Entrando..." : "Entrar"}
        </Text>
      </Pressable>

      <Pressable accessibilityRole="button" onPress={onGoToRegister}>
        <Text style={{ color: tokens.primary, fontSize: tokens.fontSize, textAlign: "center" }}>
          Ainda não tem conta — criar agora
        </Text>
      </Pressable>
    </View>
  );
}
