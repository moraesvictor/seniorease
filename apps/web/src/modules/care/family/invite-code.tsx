"use client";

import type { CreatedCode } from "@seniorease/domain";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { formatDateTime } from "./format";
import { CodeText } from "./ui";

export function InviteCode({ invite }: { invite: CreatedCode }) {
  const heading = useRef<HTMLHeadingElement>(null);
  const [copyResult, setCopyResult] = useState("");

  useEffect(() => heading.current?.focus(), []);

  async function copy() {
    try {
      await navigator.clipboard.writeText(invite.code);
      setCopyResult("Código copiado.");
    } catch {
      setCopyResult("Não foi possível copiar. Anote o código acima.");
    }
  }

  return (
    <Card as="section" className="se-section" aria-labelledby="fam-code-heading">
      <h2 id="fam-code-heading" tabIndex={-1} ref={heading}>
        Código do convite
      </h2>
      <CodeText code={invite.code} />
      <div className="se-actions">
        <Button onClick={copy}>Copiar código</Button>
      </div>
      <p role="status">{copyResult}</p>
      <p>
        Vale por 48 horas, até {formatDateTime(invite.expiresAt)}. Serve para uma pessoa só.
      </p>
      <p>A pessoa entra no SeniorEase com a conta dela, escolhe &quot;Entrar com um código&quot;, digita este código e aceita.</p>
    </Card>
  );
}
