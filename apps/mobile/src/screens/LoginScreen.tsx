import AsyncStorage from "@react-native-async-storage/async-storage";
import { useState } from "react";
import { Text, View } from "react-native";
import { apiFetch } from "../lib/api-client";
import { useAccessibility } from "../accessibility/useAccessibility";
import { Button } from "../components/ui/Button";
import { Input } from "../components/ui/Input";

export function LoginScreen({
  onLoggedIn,
  onGoToRegister,
}: {
  onLoggedIn: () => void;
  onGoToRegister: () => void;
}) {
  const { tokens, syncFromAccount } = useAccessibility();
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
      await syncFromAccount();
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

      <Input
        label="Email"
        autoCapitalize="none"
        keyboardType="email-address"
        value={email}
        onChangeText={setEmail}
      />
      <Input label="Senha" secureTextEntry value={password} onChangeText={setPassword} />

      {error && <Text accessibilityRole="alert" style={{ color: tokens.danger, fontSize: tokens.fontSize }}>{error}</Text>}

      <Button onPress={handleSubmit} disabled={isSubmitting}>
        {isSubmitting ? "Entrando..." : "Entrar"}
      </Button>

      <Button variant="secondary" onPress={onGoToRegister}>
        Ainda não tem conta — criar agora
      </Button>
    </View>
  );
}
