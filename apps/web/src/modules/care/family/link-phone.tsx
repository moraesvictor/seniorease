"use client";

import type { CreatedCode, PairedDevice } from "@seniorease/domain";
import { QRCodeSVG } from "qrcode.react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { CheckCircleIcon } from "@/components/ui/icons";
import { careClient } from "../care-client";
import { useFamily } from "./family-context";
import { formatInstant } from "./format";
import { CodeText, ErrorNote } from "./ui";

const VALIDITY = 15 * 60_000;
const CHECK_INTERVAL = 10_000;

export interface PairingCode extends CreatedCode {
  validUntil: number;
  knownDeviceIds: string[];
}

export async function requestPairingCode(personId: string): Promise<PairingCode> {
  const known = await careClient.devices(personId);
  const created = await careClient.createPairingCode(personId);
  return { ...created, validUntil: Date.now() + VALIDITY, knownDeviceIds: known.map(({ id }) => id) };
}

interface LinkPhoneProps {
  personId: string;
  name: string;
  initialCode?: PairingCode | null;
  initialError?: string | null;
  onLinked: (devices: PairedDevice[]) => void;
}

export function LinkPhone({ personId, name, initialCode = null, initialError = null, onLinked }: LinkPhoneProps) {
  const { explain } = useFamily();
  const [pairing, setPairing] = useState(initialCode);
  const [isExpired, setIsExpired] = useState(false);
  const [linkedLabel, setLinkedLabel] = useState<string | null>(null);
  const [error, setError] = useState(initialError);
  const [isCreating, setIsCreating] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const reportLinked = useRef(onLinked);

  useEffect(() => {
    reportLinked.current = onLinked;
  }, [onLinked]);

  useEffect(() => {
    if (!pairing) return;
    let isActive = true;

    async function check() {
      if (!pairing || document.visibilityState !== "visible") return;
      const devices = await careClient.devices(personId).catch(() => null);
      if (!isActive) return;
      const linked = devices?.find(({ id }) => !pairing.knownDeviceIds.includes(id));
      if (devices && linked) {
        setLinkedLabel(linked.label);
        setPairing(null);
        reportLinked.current(devices);
        heading.current?.focus();
        return;
      }
      if (Date.now() >= pairing.validUntil) {
        setIsExpired(true);
        setPairing(null);
      }
    }

    const interval = setInterval(() => void check(), CHECK_INTERVAL);
    const checkNow = () => void check();
    window.addEventListener("focus", checkNow);
    return () => {
      isActive = false;
      clearInterval(interval);
      window.removeEventListener("focus", checkNow);
    };
  }, [pairing, personId]);

  async function createCode() {
    if (isCreating) return;
    setIsCreating(true);
    setError(null);
    try {
      setPairing(await requestPairingCode(personId));
      setIsExpired(false);
      setLinkedLabel(null);
      heading.current?.focus();
    } catch (cause) {
      setError(explain(cause));
    } finally {
      setIsCreating(false);
    }
  }

  return (
    <Card as="section" className="se-section" aria-labelledby="link-heading">
      <h2 id="link-heading" tabIndex={-1} ref={heading}>
        {linkedLabel === null ? `Conectar o celular de ${name}` : "Celular conectado"}
      </h2>

      {linkedLabel !== null && (
        <p role="status" className="fam-status fam-status-confirmed">
          <CheckCircleIcon />
          <span>
            {linkedLabel} já mostra o dia de {name}.
          </span>
        </p>
      )}

      {pairing && (
        <>
          <p>Código para digitar no celular de {name}:</p>
          <CodeText code={pairing.code} />
          <p>
            Vale por 15 minutos, até {formatInstant(pairing.validUntil)}. Serve para um celular só.
          </p>
          <h3>Como fazer</h3>
          <ol className="fam-steps">
            <li>Pegue o celular de {name}.</li>
            <li>
              Nesse celular, abra o navegador de internet, como o Chrome, e digite este endereço:{" "}
              <strong className="fam-address">{window.location.host}</strong>
            </li>
            <li>Toque em &quot;Idoso&quot;.</li>
            <li>Digite o código acima.</li>
          </ol>
          <p>Use o site, no navegador. O aplicativo antigo do SeniorEase para Android não tem essa tela.</p>
          <h3>Ou use a câmera</h3>
          <p>Aponte a câmera do celular de {name} para este QR code. Ele abre a tela com o código.</p>
          <div className="fam-qr">
            <QRCodeSVG
              value={`${window.location.origin}/pair#${pairing.code}`}
              title={`QR code que leva ao código ${pairing.code}`}
              level="M"
              marginSize={4}
              size={240}
            />
          </div>
          <p role="status">Esperando o celular. Esta tela avisa quando ele for conectado.</p>
        </>
      )}

      {isExpired && !pairing && <p role="status">O código venceu. Crie um novo para continuar.</p>}
      {!pairing && !isExpired && linkedLabel === null && (
        <p>Tenha o celular de {name} em mãos. O código vale por 15 minutos.</p>
      )}
      {error && <ErrorNote>{error}</ErrorNote>}

      <div className="se-actions">
        <Button
          variant={pairing || linkedLabel !== null ? "secondary" : "primary"}
          aria-disabled={isCreating}
          onClick={() => void createCode()}
        >
          {isCreating
            ? "Criando..."
            : linkedLabel !== null
              ? "Conectar outro celular"
              : pairing || isExpired
                ? "Criar um código novo"
                : "Criar código"}
        </Button>
      </div>
      {pairing && <p className="se-muted">Um código novo cancela este.</p>}
    </Card>
  );
}
