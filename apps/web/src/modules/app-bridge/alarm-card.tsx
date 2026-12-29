"use client";

import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { CheckCircleIcon } from "@/components/ui/icons";
import { AttentionIcon } from "@/modules/care/family/ui";
import { useAlarmProblem, useAlarmStatus } from "./alarm-status";
import { openAlarmSettings } from "./app-bridge";
import { useInsideApp } from "./use-inside-app";
import "./app-bridge.css";

const SettingsButton = () => (
  <div className="pe-wide">
    <Button variant="secondary" onClick={openAlarmSettings}>
      Ajustes do alarme
    </Button>
  </div>
);

export function AlarmCard() {
  const isInside = useInsideApp();
  const status = useAlarmStatus();
  if (!isInside) return null;

  return (
    <Card as="section" className="se-section" aria-labelledby="alarm-heading">
      <h2 id="alarm-heading">Alarme</h2>
      {status === null && <p>Ainda não sabemos se o alarme está pronto. Toque em Ajustes do alarme para conferir.</p>}
      {status?.isReady && (
        <p className="app-alarm-state">
          <CheckCircleIcon />
          <strong>Tudo certo. O alarme está pronto para tocar.</strong>
        </p>
      )}
      {status && !status.isReady && (
        <>
          <p className="app-alarm-state">
            <AttentionIcon />
            <strong>O alarme pode não tocar.{status.missing.length > 0 && " Falta:"}</strong>
          </p>
          {status.missing.length > 0 && (
            <ul className="app-alarm-missing">
              {status.missing.map((text) => (
                <li key={text}>{text}</li>
              ))}
            </ul>
          )}
        </>
      )}
      <SettingsButton />
    </Card>
  );
}

export function AlarmNotice() {
  const isInside = useInsideApp();
  const hasProblem = useAlarmProblem();
  if (!isInside || !hasProblem) return null;

  return (
    <Card as="section" className="se-section" aria-labelledby="alarm-notice-heading">
      <h2 id="alarm-notice-heading" className="app-alarm-state">
        <AttentionIcon />
        <span>O alarme pode não tocar</span>
      </h2>
      <p>Falta um ajuste neste celular. Se precisar, peça ajuda para quem cuida da sua rotina.</p>
      <SettingsButton />
    </Card>
  );
}
