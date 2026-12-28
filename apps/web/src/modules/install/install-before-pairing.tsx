import { AuthShell } from "@/components/auth-shell";
import { BackToStart } from "@/components/back-to-start";
import { Button } from "@/components/ui/Button";
import { ButtonLink } from "@/components/ui/ButtonLink";
import type { InstallDevice } from "./detect";

export function InstallBeforePairing({ device, onContinue }: { device: InstallDevice; onContinue: () => void }) {
  return (
    <AuthShell>
      <BackToStart />
      <h1>Instale o SeniorEase antes de conectar</h1>
      <p>
        No {device}, o ícone da tela inicial não aproveita a conexão feita aqui no navegador. Se conectar agora e
        instalar depois, vai precisar de um código novo.
      </p>
      <h2>A melhor ordem</h2>
      <ol className="se-plain-list">
        <li>Instale o SeniorEase.</li>
        <li>Abra pelo ícone novo.</li>
        <li>Toque em &quot;Idoso&quot; e digite o código.</li>
      </ol>
      <p>Seu código ainda não foi usado.</p>
      <div className="pe-wide">
        <ButtonLink href="/install">Instalar primeiro</ButtonLink>
        <Button variant="secondary" onClick={onContinue}>
          Continuar no navegador
        </Button>
      </div>
    </AuthShell>
  );
}
