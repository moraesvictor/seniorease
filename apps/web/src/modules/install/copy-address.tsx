"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";

export function CopyAddress({ browser }: { browser: "Chrome" | "Safari" }) {
  const [result, setResult] = useState("");
  const { origin, host } = window.location;

  async function copy() {
    try {
      await navigator.clipboard.writeText(`${origin}/install`);
      setResult(`Endereço copiado. Abra o ${browser} e cole.`);
    } catch {
      setResult(`Não foi possível copiar. Digite o endereço no ${browser}.`);
    }
  }

  return (
    <div className="se-stack">
      <p>
        Não achou? Abra o {browser} e digite este endereço: <strong className="ins-address">{host}/install</strong>
      </p>
      <div className="se-actions">
        <Button variant="secondary" onClick={copy}>
          Copiar endereço
        </Button>
      </div>
      <p role="status" className="pe-live">
        {result}
      </p>
    </div>
  );
}
