import AsyncStorage from "@react-native-async-storage/async-storage";
import { useState } from "react";
import { Text, View } from "react-native";
import { useAccessibility } from "../accessibility/useAccessibility";
import { apiFetch } from "../lib/api-client";
import { Button } from "../components/ui/Button";
import { Input } from "../components/ui/Input";

export function RegisterScreen({ onRegistered, onGoToLogin }: { onRegistered: () => void; onGoToLogin: () => void }) {
  const { tokens, updateSettings } = useAccessibility();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit() {
    setError(null);

    if (password.length < 8) {
      setError("A senha precisa ter ao menos 8 caracteres.");
      return;
    }

    setIsSubmitting(true);
    try {
      const { accessToken } = await apiFetch<{ accessToken: string }>("/auth/register", {
        method: "POST",
        body: JSON.stringify({ name, email, password }),
      });
      await AsyncStorage.setItem("seniorease:token", accessToken);
      await updateSettings({}).catch(() => undefined);
      onRegistered();
    } catch {
      setError("Não foi possível criar sua conta. Verifique os dados e tente novamente.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <View style={{ flex: 1, backgroundColor: tokens.background, padding: tokens.spacing * 3, gap: tokens.spacing * 2 }}>
      <Text style={{ fontSize: tokens.fontSize * 1.5, fontWeight: "700", color: tokens.text }}>
        Criar minha conta
      </Text>
      <Text style={{ fontSize: tokens.fontSize, color: tokens.text }}>
        Leva menos de um minuto. Você poderá ajustar fonte, contraste e mais depois.
      </Text>

      <Input label="Nome completo" value={name} onChangeText={setName} />
      <Input label="Email" autoCapitalize="none" keyboardType="email-address" value={email} onChangeText={setEmail} />
      <Input label="Senha (mínimo 8 caracteres)" secureTextEntry value={password} onChangeText={setPassword} />

      {error && <Text accessibilityRole="alert" style={{ color: tokens.danger, fontSize: tokens.fontSize }}>{error}</Text>}

      <Button onPress={handleSubmit} disabled={isSubmitting}>
        {isSubmitting ? "Criando conta..." : "Criar conta"}
      </Button>

      <Button variant="secondary" onPress={onGoToLogin}>
        Já tenho uma conta — entrar
      </Button>
    </View>
  );
}
