import Link from "next/link";

export default function HomePage() {
  return (
    <main style={{ padding: "calc(var(--base-spacing) * var(--spacing-scale) * 3)", maxWidth: 720, margin: "0 auto" }}>
      <h1>SeniorEase</h1>
      <p>Sua experiência digital, do seu jeito.</p>
      <div style={{ display: "flex", gap: 16, flexWrap: "wrap" }}>
        <Link href="/login">
          <button type="button">Entrar</button>
        </Link>
        <Link href="/register">
          <button type="button">Criar minha conta</button>
        </Link>
      </div>
    </main>
  );
}
