"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { useAccessibility } from "@/accessibility/use-accessibility";
import { BackToStart } from "@/components/back-to-start";
import { AuthShell } from "@/components/auth-shell";
import { GoogleSignIn } from "@/components/google-sign-in";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { apiFetch } from "@/lib/api-client";
import { startSession } from "@/modules/care/session";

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
      startSession(accessToken, "account");
      await syncFromAccount();
      router.push("/family");
    } catch {
      setError("Não foi possível entrar. Verifique seu email e senha e tente novamente.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <AuthShell>
      <BackToStart />
      <h1>Entrar no SeniorEase</h1>
      <form onSubmit={handleSubmit} className="se-form">
        <Input label="Email" type="email" required value={email} onChange={(event) => setEmail(event.target.value)} />
        <Input
          label="Senha"
          type="password"
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
        {error && (
          <p role="alert" className="se-alert">
            {error}
          </p>
        )}
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Entrando..." : "Entrar"}
        </Button>
      </form>
      <GoogleSignIn />
      <p className="se-auth-switch">
        Ainda não tem uma conta? <Link href="/register">Criar minha conta</Link>
      </p>
    </AuthShell>
  );
}
