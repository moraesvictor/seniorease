"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { useAccessibility } from "@/accessibility/use-accessibility";
import { BackToStart } from "@/components/back-to-start";
import { AuthShell } from "@/components/auth-shell";
import { GoogleSignIn } from "@/components/google-sign-in";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { WaitNotice } from "@/components/waiting";
import { apiFetch, timeoutSignal, WAKE_TIMEOUT_MS } from "@/lib/api-client";
import { entryError } from "@/modules/care/entry-error";
import { sessionExpired, startSession, takeReturnPath } from "@/modules/care/session";

export default function LoginPage() {
  const router = useRouter();
  const { syncFromAccount } = useAccessibility();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [hasExpired, setHasExpired] = useState(false);

  useEffect(() => setHasExpired(sessionExpired()), []);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (isSubmitting) return;
    setError(null);
    setIsSubmitting(true);
    try {
      const { accessToken } = await apiFetch<{ accessToken: string }>("/auth/login", {
        method: "POST",
        signal: timeoutSignal(WAKE_TIMEOUT_MS),
        body: JSON.stringify({ email, password }),
      });
      startSession(accessToken, "account");
      await syncFromAccount();
      router.push(takeReturnPath());
    } catch (failure) {
      setError(entryError(failure, "Não foi possível entrar. Verifique seu email e senha e tente novamente."));
      setIsSubmitting(false);
    }
  }

  return (
    <AuthShell>
      <BackToStart />
      <h1>Entrar no SeniorEase</h1>
      {hasExpired && (
        <p role="status" className="se-note">
          Sua sessão terminou. Entre de novo para continuar de onde parou.
        </p>
      )}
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
        <Button type="submit" busy={isSubmitting}>
          {isSubmitting ? "Entrando..." : "Entrar"}
        </Button>
        {isSubmitting && <WaitNotice label="Entrando" />}
      </form>
      <GoogleSignIn />
      <p className="se-auth-switch">
        Ainda não tem uma conta? <Link prefetch href="/register">Criar minha conta</Link>
      </p>
    </AuthShell>
  );
}
