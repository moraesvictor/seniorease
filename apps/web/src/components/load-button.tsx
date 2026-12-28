"use client";

import { useState } from "react";
import { Button, type ButtonProps } from "./ui/Button";
import { WaitNotice } from "./waiting";

interface LoadButtonProps {
  label: string;
  busyLabel: string;
  variant?: ButtonProps["variant"];
  onLoad: () => unknown;
}

export function LoadButton({ label, busyLabel, variant, onLoad }: LoadButtonProps) {
  const [isBusy, setIsBusy] = useState(false);

  async function handleClick() {
    setIsBusy(true);
    try {
      await onLoad();
    } finally {
      setIsBusy(false);
    }
  }

  return (
    <>
      <Button variant={variant} busy={isBusy} onClick={() => void handleClick()}>
        {isBusy ? busyLabel : label}
      </Button>
      {isBusy && <WaitNotice label={busyLabel} />}
    </>
  );
}

export function RetryButton({ variant, onRetry }: { variant?: ButtonProps["variant"]; onRetry: () => unknown }) {
  return <LoadButton label="Tentar de novo" busyLabel="Tentando de novo..." variant={variant} onLoad={onRetry} />;
}
