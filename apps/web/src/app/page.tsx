import Link from "next/link";

export default function HomePage() {
  return (
    <main style={{ padding: "calc(var(--base-spacing) * var(--spacing-scale) * 3)", maxWidth: 720, margin: "0 auto" }}>
      <h1>SeniorEase</h1>
      <p>Sua experiência digital, do seu jeito.</p>
      <Link href="/login">
        <button type="button">Entrar</button>
      </Link>
    </main>
  );
}
