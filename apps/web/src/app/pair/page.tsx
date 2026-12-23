"use client";

import type { PairDeviceResult } from "@seniorease/domain";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { useAccessibility } from "@/accessibility/use-accessibility";
import { AuthShell } from "@/components/auth-shell";
import { BackToStart } from "@/components/back-to-start";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { ApiError } from "@/lib/api-client";
import { careClient } from "@/modules/care/care-client";
import { errorText } from "@/modules/care/care-text";
import { startSession } from "@/modules/care/session";

const CODE_LENGTH = 8;

const cleanCode = (value: string) => (value.split("#").pop() ?? "").replace(/[^a-z0-9]/gi, "").toUpperCase();

function pairingError(failure: unknown) {
  if (failure instanceof ApiError && failure.status < 500 && failure.status !== 429) {
    return "Este código não funciona. Ele pode estar errado, já ter sido usado ou ter vencido. Crie um novo código no celular da rede de apoio.";
  }
  return errorText(failure, "Não foi possível conectar este celular agora. Tente de novo.");
}

export default function PairPage() {
  const router = useRouter();
  const { syncFromAccount } = useAccessibility();
  const [code, setCode] = useState("");
  const [paired, setPaired] = useState<PairDeviceResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isWaiting, setIsWaiting] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const isPairing = useRef(false);

  const pair = useCallback(async (value: string) => {
    if (isPairing.current) return;
    setError(null);
    if (value.length !== CODE_LENGTH) {
      setError("O código tem 8 letras e números. Confira e digite de novo.");
      return;
    }
    isPairing.current = true;
    setIsWaiting(true);
    try {
      setPaired(await careClient.pairDevice(value));
    } catch (failure) {
      setError(pairingError(failure));
    } finally {
      isPairing.current = false;
      setIsWaiting(false);
    }
  }, []);

  useEffect(() => {
    function readLink() {
      if (!window.location.hash) return;
      const linked = cleanCode(window.location.hash);
      window.history.replaceState(window.history.state, "", window.location.pathname);
      setCode(linked);
      void pair(linked);
    }
    readLink();
    window.addEventListener("hashchange", readLink);
    return () => window.removeEventListener("hashchange", readLink);
  }, [pair]);

  useEffect(() => {
    if (paired) heading.current?.focus();
  }, [paired]);

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    void pair(cleanCode(code));
  }

  async function handleConfirm() {
    if (!paired) return;
    setIsWaiting(true);
    startSession(paired.accessToken, "device");
    await syncFromAccount();
    router.replace("/today");
  }

  function handleWrongPerson() {
    setPaired(null);
    setCode("");
    setError("Este celular não foi conectado. Crie um novo código para a pessoa certa no celular da rede de apoio.");
  }

  if (paired) {
    return (
      <AuthShell>
        <h1 ref={heading} tabIndex={-1} className="pe-focus">
          Este celular é de {paired.personName}?
        </h1>
        <p>Ele vai mostrar só os remédios e as atividades de {paired.personName}.</p>
        <div className="pe-wide">
          <Button disabled={isWaiting} onClick={handleConfirm}>
            {isWaiting ? "Conectando..." : "Sim, conectar"}
          </Button>
          <Button variant="secondary" disabled={isWaiting} onClick={handleWrongPerson}>
            Não é
          </Button>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell>
      <BackToStart />
      <h1>Digite o código que aparece no celular da rede de apoio</h1>
      <form className="se-form" onSubmit={handleSubmit} noValidate>
        <Input
          label="Código de 8 letras e números"
          type="text"
          className="pe-code-input"
          autoComplete="off"
          autoCapitalize="characters"
          autoCorrect="off"
          spellCheck={false}
          value={code}
          onChange={(event) => setCode(event.target.value)}
        />
        {error && (
          <p role="alert" className="se-alert">
            {error}
          </p>
        )}
        <Button type="submit" disabled={isWaiting}>
          {isWaiting ? "Conferindo..." : "Continuar"}
        </Button>
      </form>
      <p className="se-lead">Quem cuida da rotina cria o código no próprio celular, na parte Família.</p>
    </AuthShell>
  );
}
