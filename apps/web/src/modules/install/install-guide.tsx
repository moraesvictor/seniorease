"use client";

import Link from "next/link";
import { QRCodeSVG } from "qrcode.react";
import { useEffect, useRef, useState } from "react";
import { AuthShell } from "@/components/auth-shell";
import { BackToStart } from "@/components/back-to-start";
import { Button } from "@/components/ui/Button";
import { ButtonLink } from "@/components/ui/ButtonLink";
import { Card } from "@/components/ui/Card";
import { CheckCircleIcon } from "@/components/ui/icons";
import { Waiting } from "@/components/waiting";
import { hasToken, readAccess, type Access } from "@/modules/care/session";
import { CopyAddress } from "./copy-address";
import { isApple, type InstallDevice } from "./detect";
import { InstallIcon } from "./install-icons";
import { askToInstall, type InstallState } from "./install-state";
import { InstallSteps } from "./install-steps";
import { useInstall } from "./use-install";
import "./install.css";

const PROMPT_WAIT = 2_000;

const BACK: Record<Access, { href: string; label: string }> = {
  device: { href: "/dashboard", label: "Voltar para Ajustes" },
  account: { href: "/profile", label: "Voltar para o Perfil" },
};
const HOME: Record<Access, string> = { device: "/today", account: "/family" };

function Back({ access }: { access: Access | null }) {
  if (!access) return <BackToStart />;
  return (
    <Link prefetch href={BACK[access].href} className="pe-back">
      {BACK[access].label}
    </Link>
  );
}

function useLatePrompt(isExpected: boolean) {
  const [isLate, setIsLate] = useState(false);
  useEffect(() => {
    if (!isExpected) return;
    const timeout = setTimeout(() => setIsLate(true), PROMPT_WAIT);
    return () => clearTimeout(timeout);
  }, [isExpected]);
  return isExpected && !isLate;
}

function InstallButton({ onAnswer }: { onAnswer: (outcome: string) => void }) {
  const [isAsking, setIsAsking] = useState(false);

  async function install() {
    setIsAsking(true);
    onAnswer(await askToInstall());
    setIsAsking(false);
  }

  return (
    <div className="pe-wide">
      <Button className="pe-take" busy={isAsking} onClick={install}>
        <InstallIcon />
        {isAsking ? "Esperando sua resposta..." : "Instalar"}
      </Button>
      <p>O celular vai perguntar se você quer instalar. Toque em &quot;Instalar&quot; de novo.</p>
    </div>
  );
}

function InstallDone({ isConfirmed }: { isConfirmed: boolean }) {
  return (
    <div className="pe-done">
      <CheckCircleIcon />
      <h2>{isConfirmed ? "SeniorEase instalado" : "O celular está instalando"}</h2>
      <p>Procure o ícone do SeniorEase na tela inicial. Ele pode levar alguns segundos para aparecer.</p>
    </div>
  );
}

function OnComputer() {
  return (
    <Card as="section" className="se-section" aria-labelledby="computer-heading">
      <h2 id="computer-heading">A instalação é feita no celular</h2>
      <p>Aponte a câmera do celular para este QR code. Ele abre esta mesma tela no celular.</p>
      <div className="ins-qr">
        <QRCodeSVG
          value={`${window.location.origin}/install`}
          title="QR code que abre a tela Instalar no celular"
          level="M"
          marginSize={4}
          size={240}
        />
      </div>
      <p>
        Ou digite este endereço no navegador do celular:{" "}
        <strong className="ins-address">{window.location.host}/install</strong>
      </p>
    </Card>
  );
}

function BySteps({ way, device }: Pick<InstallState, "way" | "device">) {
  if (way === "computer") return <OnComputer />;
  const isInApp = way === "in-app";
  return (
    <Card as="section" className="se-section" aria-labelledby="steps-heading">
      <h2 id="steps-heading">{isInApp ? "Abra no navegador primeiro" : `Passo a passo no ${device}`}</h2>
      {isInApp && (
        <p>Este site abriu dentro de outro aplicativo, como o WhatsApp ou o Instagram. Por aqui não dá para instalar.</p>
      )}
      <InstallSteps way={way} />
      {(isInApp || way.endsWith("-other")) && <CopyAddress browser={isApple(device) ? "Safari" : "Chrome"} />}
    </Card>
  );
}

function AfterOnApple({ device, isConnected }: { device: InstallDevice; isConnected: boolean }) {
  return (
    <section className="se-section" aria-labelledby="after-heading">
      <h2 id="after-heading">Depois de instalar</h2>
      <p>Feche o navegador e abra o SeniorEase pelo ícone novo. Ele não aproveita o que foi feito aqui e pede para entrar de novo.</p>
      <h3>Se este {device} é do idoso</h3>
      <p>
        Toque em &quot;Idoso&quot; e digite o código. Não use a câmera: o QR code abre no navegador, e não no ícone.
      </p>
      {isConnected && (
        <p className="se-note">
          Este {device} já está conectado aqui no navegador. Para usar o ícone, quem cuida da rotina precisa desconectar este
          celular na parte Família e criar um código novo. Instale quando essa pessoa puder ajudar.
        </p>
      )}
      <h3>Se este {device} é seu</h3>
      <p>Toque em &quot;Rede de apoio&quot; e entre de novo na sua conta.</p>
    </section>
  );
}

function Benefits({ hasOldApp }: { hasOldApp: boolean }) {
  return (
    <>
      <section className="se-section" aria-labelledby="benefits-heading">
        <h2 id="benefits-heading">O que você ganha</h2>
        <ul className="se-plain-list">
          <li>O ícone fica na tela inicial do celular.</li>
          <li>Abre em tela cheia, com um toque.</li>
          <li>Está sempre atualizado, sem baixar nada de novo.</li>
          <li>Não precisa de loja de aplicativos.</li>
        </ul>
        <p className="se-note">Ele ainda não toca alarme na hora do remédio. É preciso abrir para ver.</p>
      </section>
      {hasOldApp && (
        <section className="se-section" aria-labelledby="old-app-heading">
          <h2 id="old-app-heading">Tem o aplicativo antigo?</h2>
          <p>O aplicativo antigo para Android não recebe as telas novas. Depois de instalar este, pode desinstalar o antigo.</p>
        </section>
      )}
    </>
  );
}

export function InstallGuide() {
  const install = useInstall();
  const [answer, setAnswer] = useState<string | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const isWaitingPrompt = useLatePrompt(install?.way === "android-chrome" && !install.canPrompt && answer === null);
  const access = install && hasToken() ? readAccess() : null;
  const isDone = Boolean(install?.justInstalled) || answer === "accepted";

  useEffect(() => {
    if (answer !== null) heading.current?.focus();
  }, [answer]);

  if (install?.isOpenFromIcon) {
    return (
      <AuthShell>
        <h1>O SeniorEase já está instalado</h1>
        <p>Você abriu pelo ícone. Não precisa fazer mais nada nesta tela.</p>
        <div className="pe-wide">
          <ButtonLink href={access ? HOME[access] : "/"}>Continuar</ButtonLink>
        </div>
      </AuthShell>
    );
  }

  function action() {
    if (!install || isWaitingPrompt) return <Waiting label="Vendo como instalar neste celular" shape="form" />;
    if (install.canPrompt && install.way !== "computer") return <InstallButton onAnswer={setAnswer} />;
    return <BySteps way={install.way} device={install.device} />;
  }

  return (
    <AuthShell>
      <Back access={access} />
      <div className="se-page-intro">
        <h1 ref={heading} tabIndex={-1} className="pe-focus">
          Instalar no celular
        </h1>
        <p className="se-lead">Coloque o ícone do SeniorEase na tela inicial e abra com um toque.</p>
      </div>
      <div role="status" className="pe-live">
        {answer !== null && !isDone && <p className="se-note">Não foi instalado. Se mudar de ideia, siga os passos abaixo.</p>}
        {isDone && <InstallDone isConfirmed={Boolean(install?.justInstalled)} />}
      </div>
      {!isDone && install?.wasInstalled && (
        <p className="se-note">Você já instalou neste celular. Procure o ícone do SeniorEase na tela inicial.</p>
      )}
      {!isDone && action()}
      {install && isApple(install.device) && install.way !== "in-app" && (
        <AfterOnApple device={install.device} isConnected={access === "device"} />
      )}
      <Benefits hasOldApp={Boolean(install) && !isApple(install!.device)} />
    </AuthShell>
  );
}
