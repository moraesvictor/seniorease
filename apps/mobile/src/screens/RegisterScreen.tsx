import AsyncStorage from "@react-native-async-storage/async-storage";
import { useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { useAccessibility } from "../accessibility/useAccessibility";
import { apiFetch } from "../lib/api-client";

export function RegisterScreen({ onRegistered, onGoToLogin }: { onRegistered: () => void; onGoToLogin: () => void }) {
  const { tokens } = useAccessibility();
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
      onRegistered();
    } catch {
      setError("Não foi possível criar sua conta. Verifique os dados e tente novamente.");
    } finally {
      setIsSubmitting(false);
    }
  }

  const inputStyle = {
    minHeight: tokens.minTouchTarget,
    borderWidth: 2,
    borderColor: tokens.border,
    borderRadius: 8,
    paddingHorizontal: tokens.spacing * 2,
    fontSize: tokens.fontSize,
    color: tokens.text,
  };

  return (
    <View style={{ flex: 1, backgroundColor: tokens.background, padding: tokens.spacing * 3, gap: tokens.spacing * 2 }}>
      <Text style={{ fontSize: tokens.fontSize * 1.5, fontWeight: "700", color: tokens.text }}>
        Criar minha conta
      </Text>
      <Text style={{ fontSize: tokens.fontSize, color: tokens.text }}>
        Leva menos de um minuto. Você poderá ajustar fonte, contraste e mais depois.
      </Text>

      <TextInput
        accessibilityLabel="Nome completo"
        placeholder="Nome completo"
        value={name}
        onChangeText={setName}
        style={inputStyle}
      />
      <TextInput
        accessibilityLabel="Email"
        placeholder="Email"
        autoCapitalize="none"
        keyboardType="email-address"
        value={email}
        onChangeText={setEmail}
        style={inputStyle}
      />
      <TextInput
        accessibilityLabel="Senha"
        placeholder="Senha (mínimo 8 caracteres)"
        secureTextEntry
        value={password}
        onChangeText={setPassword}
        style={inputStyle}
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
          {isSubmitting ? "Criando conta..." : "Criar conta"}
        </Text>
      </Pressable>

      <Pressable accessibilityRole="button" onPress={onGoToLogin}>
        <Text style={{ color: tokens.primary, fontSize: tokens.fontSize, textAlign: "center" }}>
          Já tenho uma conta — entrar
        </Text>
      </Pressable>
    </View>
  );
}
