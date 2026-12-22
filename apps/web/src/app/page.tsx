import { AuthShell } from "@/components/auth-shell";
import { ButtonLink } from "@/components/ui/ButtonLink";

export default function HomePage() {
  return (
    <AuthShell>
      <h1>Boas-vindas ao SeniorEase</h1>
      <div className="se-form">
        <ButtonLink href="/login">Entrar</ButtonLink>
        <ButtonLink href="/register" variant="secondary">
          Criar minha conta
        </ButtonLink>
      </div>
    </AuthShell>
  );
}
