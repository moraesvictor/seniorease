import { AuthShell } from "@/components/auth-shell";
import { ButtonLink } from "@/components/ui/ButtonLink";

export default function AccountDeletedPage() {
  return (
    <AuthShell>
      <h1>Sua conta foi excluída</h1>
      <p>Seu acesso, seu email e suas preferências não existem mais no SeniorEase.</p>
      <p>Se quiser voltar um dia, é só criar uma conta nova.</p>
      <div className="pe-wide">
        <ButtonLink href="/">Ir para o início</ButtonLink>
      </div>
    </AuthShell>
  );
}
