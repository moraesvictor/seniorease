import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { PageContainer } from "@/components/ui/PageContainer";

export default function HomePage() {
  return (
    <PageContainer>
      <h1>SeniorEase</h1>
      <p>Sua experiência digital, do seu jeito.</p>
      <div style={{ display: "flex", gap: 16, flexWrap: "wrap" }}>
        <Link href="/login">
          <Button>Entrar</Button>
        </Link>
        <Link href="/register">
          <Button variant="secondary">Criar minha conta</Button>
        </Link>
      </div>
    </PageContainer>
  );
}
