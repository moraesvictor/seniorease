"use client";

import { Button } from "@/components/ui/Button";
import { ButtonLink } from "@/components/ui/ButtonLink";
import { Card } from "@/components/ui/Card";
import { isApple } from "./detect";
import { dismissInstallInvite, shouldInvite } from "./install-state";
import { useInstall } from "./use-install";

export function InstallInvite({ onDismiss }: { onDismiss: () => void }) {
  const install = useInstall();
  if (install && (!shouldInvite(install) || install.isInviteDismissed)) return null;

  function dismiss() {
    dismissInstallInvite();
    onDismiss();
  }

  return (
    <Card
      as="section"
      className="se-section"
      aria-labelledby="install-heading"
      style={install ? undefined : { visibility: "hidden" }}
    >
      <h2 id="install-heading">Quer o ícone do SeniorEase no celular?</h2>
      <p>Ele fica na tela inicial e abre com um toque.</p>
      {install && isApple(install.device) && <p>No {install.device}, instale antes de entrar ou de digitar o código.</p>}
      <div className="se-actions">
        <ButtonLink href="/install" variant="secondary">
          Ver como instalar
        </ButtonLink>
        <Button variant="secondary" onClick={dismiss}>
          Agora não
        </Button>
      </div>
    </Card>
  );
}

export function InstallSection() {
  const install = useInstall();
  if (!install || !shouldInvite(install)) return null;

  return (
    <Card as="section" className="se-section" aria-labelledby="install-heading">
      <h2 id="install-heading">Instalar no celular</h2>
      <p>Coloque o ícone do SeniorEase na tela inicial e abra com um toque.</p>
      <div className="se-actions">
        <ButtonLink href="/install" variant="secondary">
          Ver como instalar
        </ButtonLink>
      </div>
    </Card>
  );
}
