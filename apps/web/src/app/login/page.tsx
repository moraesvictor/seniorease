"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { useAccessibility } from "@/accessibility/use-accessibility";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { PageContainer } from "@/components/ui/PageContainer";
import { apiFetch } from "@/lib/api-client";

export default function LoginPage() {
  const router = useRouter();
  const { syncFromAccount } = useAccessibility();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);
    try {
      const { accessToken } = await apiFetch<{ accessToken: string }>("/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      window.localStorage.setItem("seniorease:token", accessToken);
      await syncFromAccount();
      router.push("/dashboard");
    } catch {
      setError("Não foi possível entrar. Verifique seu email e senha e tente novamente.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <PageContainer maxWidth={480}>
      <h1>Entrar no SeniorEase</h1>
      <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        <Input label="Email" type="email" required value={email} onChange={(event) => setEmail(event.target.value)} />
        <Input
          label="Senha"
          type="password"
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
        {error && (
          <p role="alert" style={{ color: "var(--color-danger)" }}>
            {error}
          </p>
        )}
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Entrando..." : "Entrar"}
        </Button>
      </form>
      <p style={{ marginTop: 24 }}>
        Ainda não tem uma conta? <Link href="/register">Criar minha conta</Link>
      </p>
    </PageContainer>
  );
}
