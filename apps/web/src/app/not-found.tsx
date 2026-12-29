import { AuthShell } from "@/components/auth-shell";
import { ButtonLink } from "@/components/ui/ButtonLink";

export default function NotFound() {
  return (
    <AuthShell>
      <h1>Esta página não existe</h1>
      <p>O endereço pode estar errado ou a página pode ter mudado de lugar.</p>
      <div className="pe-wide">
        <ButtonLink href="/open">Ir para o início</ButtonLink>
      </div>
    </AuthShell>
  );
}
