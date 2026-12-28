"use client";

import type { PairingPreview } from "@seniorease/domain";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { useAccessibility } from "@/accessibility/use-accessibility";
import { AuthShell } from "@/components/auth-shell";
import { BackToStart } from "@/components/back-to-start";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { WaitNotice } from "@/components/waiting";
import { ApiError } from "@/lib/api-client";
import { careClient } from "@/modules/care/care-client";
import { errorText } from "@/modules/care/care-text";
import { forgetPairAttempt, readPairAttempt, startPairAttempt } from "@/modules/care/pair-attempt";
import { startSession } from "@/modules/care/session";
import { InstallBeforePairing } from "@/modules/install/install-before-pairing";
import { pairInBrowserAnyway, shouldInstallBeforePairing } from "@/modules/install/install-state";
import { useInstall } from "@/modules/install/use-install";

const CODE_LENGTH = 8;

const cleanCode = (value: string) => (value.split("#").pop() ?? "").replace(/[^a-z0-9]/gi, "").toUpperCase();

const isRefused = (failure: unknown) =>
  failure instanceof ApiError && failure.status < 500 && failure.status !== 429;

function pairingError(failure: unknown) {
  if (isRefused(failure)) {
    return "Este código não funciona. Ele pode estar errado, já ter sido usado ou ter vencido. Crie um novo código no celular da rede de apoio.";
  }
  return errorText(failure, "Não foi possível conectar este celular agora. Tente de novo.");
}

export default function PairPage() {
  const router = useRouter();
  const { syncFromAccount } = useAccessibility();
  const [code, setCode] = useState("");
  const [found, setFound] = useState<(PairingPreview & { code: string }) | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isWaiting, setIsWaiting] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const start = useRef<HTMLHeadingElement>(null);
  const install = useInstall();
  const shouldWarn = install && shouldInstallBeforePairing(install);
  const [hasContinued, setHasContinued] = useState(false);
  const isBusy = useRef(false);

  const look = useCallback(async (value: string) => {
    if (isBusy.current) return;
    setError(null);
    if (value.length !== CODE_LENGTH) {
      setError("O código tem 8 letras e números. Confira e digite de novo.");
      return;
    }
    const unanswered = readPairAttempt(value);
    if (unanswered) {
      setFound({ code: value, personName: unanswered.personName });
      return;
    }
    isBusy.current = true;
    setIsWaiting(true);
    try {
      setFound({ code: value, ...(await careClient.previewPairing(value)) });
    } catch (failure) {
      setError(pairingError(failure));
    } finally {
      isBusy.current = false;
      setIsWaiting(false);
    }
  }, []);

  useEffect(() => {
    if (shouldWarn !== false) return;
    function readLink() {
      if (!window.location.hash) return;
      const linked = cleanCode(window.location.hash);
      window.history.replaceState(window.history.state, "", window.location.pathname);
      setCode(linked);
      setFound(null);
      void look(linked);
    }
    readLink();
    window.addEventListener("hashchange", readLink);
    return () => window.removeEventListener("hashchange", readLink);
  }, [look, shouldWarn]);

  useEffect(() => {
    if (hasContinued) start.current?.focus();
  }, [hasContinued]);

  useEffect(() => {
    if (found) heading.current?.focus();
  }, [found]);

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    void look(cleanCode(code));
  }

  async function handleConfirm() {
    if (!found || isBusy.current) return;
    isBusy.current = true;
    setError(null);
    setIsWaiting(true);
    try {
      const { attemptId } = startPairAttempt(found.code, found.personName);
      const { accessToken } = await careClient.pairDevice(found.code, attemptId);
      forgetPairAttempt();
      startSession(accessToken, "device");
      await syncFromAccount();
      router.replace("/today");
    } catch (failure) {
      if (isRefused(failure)) {
        forgetPairAttempt();
        setFound(null);
      }
      setError(pairingError(failure));
      setIsWaiting(false);
    } finally {
      isBusy.current = false;
    }
  }

  function handleWrongPerson() {
    const mayBeConnected = found && readPairAttempt(found.code);
    setFound(null);
    setCode("");
    setError(
      mayBeConnected
        ? "A resposta da tentativa anterior não chegou, então este celular pode ter sido conectado. Peça para a rede de apoio conferir os celulares conectados e desconectar este."
        : "Este celular não foi conectado. O mesmo código ainda serve: use no celular da pessoa certa antes de ele vencer.",
    );
  }

  function handleContinue() {
    pairInBrowserAnyway();
    setHasContinued(true);
  }

  if (install && shouldWarn) return <InstallBeforePairing device={install.device} onContinue={handleContinue} />;

  if (found) {
    return (
      <AuthShell>
        <h1 ref={heading} tabIndex={-1} className="pe-focus" data-keep>
          Este celular é de {found.personName}?
        </h1>
        <p>Ele vai mostrar só os remédios e as atividades de {found.personName}.</p>
        {error && (
          <p role="alert" className="se-alert">
            {error}
          </p>
        )}
        <div className="pe-wide">
          <Button busy={isWaiting} onClick={handleConfirm}>
            {isWaiting ? "Conectando..." : "Sim, conectar"}
          </Button>
          <Button variant="secondary" disabled={isWaiting} onClick={handleWrongPerson}>
            Não é
          </Button>
        </div>
        {isWaiting && <WaitNotice label="Conectando" />}
      </AuthShell>
    );
  }

  return (
    <AuthShell>
      <BackToStart />
      <h1 ref={start} tabIndex={-1} className="pe-focus">
        Digite o código que aparece no celular da rede de apoio
      </h1>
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
        <Button type="submit" busy={isWaiting}>
          {isWaiting ? "Conferindo..." : "Continuar"}
        </Button>
        {isWaiting && <WaitNotice label="Conferindo o código" />}
      </form>
      <p className="se-lead">Quem cuida da rotina cria o código no próprio celular, na parte Família.</p>
    </AuthShell>
  );
}
