"use client";

import { useEffect, useState } from "react";
import { AuthShell } from "@/components/auth-shell";
import { Button } from "@/components/ui/Button";
import { ButtonLink } from "@/components/ui/ButtonLink";
import { WaitNotice } from "@/components/waiting";
import { canReloadAlone, reload } from "@/modules/updates/reload";

const isMissingFile = ({ name, message }: Error) => name === "ChunkLoadError" || /^Loading (CSS )?chunk /.test(message);

export default function ErrorPage({ error }: { error: Error }) {
  const [isRecovering, setIsRecovering] = useState(() => isMissingFile(error));

  useEffect(() => {
    if (!isMissingFile(error)) return;
    if (canReloadAlone("missing-file")) reload("missing-file");
    else setIsRecovering(false);
  }, [error]);

  return (
    <AuthShell>
      {isRecovering ? (
        <>
          <h1>Atualizando o SeniorEase</h1>
          <WaitNotice label="Atualizando" />
        </>
      ) : (
        <>
          <h1>Esta tela não abriu direito</h1>
          <p>Não foi culpa sua. Tente de novo.</p>
          <div className="pe-wide">
            <Button onClick={() => reload("missing-file")}>Tentar de novo</Button>
            <ButtonLink href="/open" variant="secondary">
              Ir para o início
            </ButtonLink>
          </div>
        </>
      )}
    </AuthShell>
  );
}
