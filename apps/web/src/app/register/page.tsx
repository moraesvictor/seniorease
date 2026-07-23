"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { apiFetch } from "../../lib/api-client";

export default function RegisterPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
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
      window.localStorage.setItem("seniorease:token", accessToken);
      router.push("/dashboard");
    } catch {
      setError("Não foi possível criar sua conta. Verifique os dados e tente novamente.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main style={{ padding: "calc(var(--base-spacing) * var(--spacing-scale) * 3)", maxWidth: 480, margin: "0 auto" }}>
      <h1>Criar minha conta</h1>
      <p>Leva menos de um minuto. Você poderá ajustar fonte, contraste e mais depois.</p>
      <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        <label htmlFor="name">
          Nome completo
          <input
            id="name"
            type="text"
            required
            value={name}
            onChange={(event) => setName(event.target.value)}
            style={{ display: "block", width: "100%", minHeight: 48, fontSize: "1em" }}
          />
        </label>
        <label htmlFor="email">
          Email
          <input
            id="email"
            type="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            style={{ display: "block", width: "100%", minHeight: 48, fontSize: "1em" }}
          />
        </label>
        <label htmlFor="password">
          Senha (mínimo 8 caracteres)
          <input
            id="password"
            type="password"
            required
            minLength={8}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            style={{ display: "block", width: "100%", minHeight: 48, fontSize: "1em" }}
          />
        </label>
        {error && (
          <p role="alert" style={{ color: "#b00020" }}>
            {error}
          </p>
        )}
        <button type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Criando conta..." : "Criar conta"}
        </button>
      </form>
      <p style={{ marginTop: 24 }}>
        Já tem uma conta? <Link href="/login">Entrar</Link>
      </p>
    </main>
  );
}
