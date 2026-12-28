"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { isInsideApp } from "@/modules/app-bridge/app-bridge";
import { markOpened } from "./opening";
import { useAppUpdate } from "./use-app-update";
import { APP_VERSION } from "./version";

export function AppUpdates() {
  const { isAvailable, updateNow } = useAppUpdate();
  const [mustFinish, setMustFinish] = useState(false);

  useEffect(markOpened, []);

  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator) || isInsideApp()) return;
    navigator.serviceWorker.register(`/sw.js?v=${APP_VERSION}`, { updateViaCache: "none" }).catch(() => undefined);
  }, []);

  if (!isAvailable) return null;

  return (
    <aside className="se-update" aria-label="Versão nova">
      <p role="status">
        {mustFinish ? "Primeiro termine o que está fazendo nesta tela. Depois toque em Atualizar." : "Tem versão nova."}
      </p>
      <Button variant="secondary" onClick={() => setMustFinish(!updateNow())}>
        Atualizar
      </Button>
    </aside>
  );
}
