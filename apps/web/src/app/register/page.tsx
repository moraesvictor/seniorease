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
import { WaitNotice } from "@/components/waiting";
import { apiFetch, timeoutSignal, WAKE_TIMEOUT_MS } from "@/lib/api-client";
import { entryError } from "@/modules/care/entry-error";
import { startSession, takeReturnPath } from "@/modules/care/session";

export default function RegisterPage() {
  const router = useRouter();
  const { updateSettings } = useAccessibility();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (isSubmitting) return;
    setError(null);

    if (password.length < 8) {
      setError("A senha precisa ter ao menos 8 caracteres.");
      return;
    }

    setIsSubmitting(true);
    try {
      const { accessToken } = await apiFetch<{ accessToken: string }>("/auth/register", {
        method: "POST",
        signal: timeoutSignal(WAKE_TIMEOUT_MS),
        body: JSON.stringify({ name, email, password }),
      });
      startSession(accessToken, "account");
      await updateSettings({}).catch(() => undefined);
      takeReturnPath();
      router.push("/family");
    } catch (failure) {
      setError(entryError(failure, "Não foi possível criar sua conta. Verifique os dados e tente novamente."));
      setIsSubmitting(false);
    }
  }

  return (
    <AuthShell>
      <BackToStart />
      <h1>Criar minha conta</h1>
      <p className="se-lead">Leva menos de um minuto. Você poderá ajustar fonte, contraste e mais depois.</p>
      <form onSubmit={handleSubmit} className="se-form">
        <Input label="Nome completo" type="text" required maxLength={80} value={name} onChange={(event) => setName(event.target.value)} />
        <Input label="Email" type="email" required value={email} onChange={(event) => setEmail(event.target.value)} />
        <Input
          label="Senha (mínimo 8 caracteres)"
          type="password"
          required
          minLength={8}
          maxLength={72}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
        {error && (
          <p role="alert" className="se-alert">
            {error}
          </p>
        )}
        <Button type="submit" busy={isSubmitting}>
          {isSubmitting ? "Criando conta..." : "Criar conta"}
        </Button>
        {isSubmitting && <WaitNotice label="Criando conta" />}
      </form>
      <GoogleSignIn />
      <p className="se-auth-switch">
        Já tem uma conta? <Link prefetch href="/login">Entrar</Link>
      </p>
    </AuthShell>
  );
}
