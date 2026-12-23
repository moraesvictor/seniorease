"use client";

import type { CareMember, CareRole } from "@seniorease/domain";
import { useEffect, useState, type ReactNode } from "react";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { Button } from "@/components/ui/Button";
import { joinNames, responsibleNames } from "../care-text";

export const ROLES: { value: CareRole; label: string; description: string }[] = [
  {
    value: "responsible",
    label: "Responsável",
    description: "Cadastra e muda remédios, atividades e a rede de apoio. Também pode excluir a pessoa.",
  },
  {
    value: "supporter",
    label: "Apoio",
    description: "Acompanha o dia, confirma remédios e avisa quando vai ver. Não muda os cadastros.",
  },
];

export function roleLabel(role: CareRole) {
  return ROLES.find((option) => option.value === role)?.label ?? "";
}

export function whoCanDelete(members: CareMember[], name: string) {
  return `Só quem é responsável pode excluir ${name}: ${joinNames(responsibleNames(members))}.`;
}

export function focusMainHeading(options?: FocusOptions) {
  document.querySelector<HTMLElement>("main h1")?.focus(options);
}

export function PageTitle({ children }: { children: ReactNode }) {
  return (
    <h1 tabIndex={-1} className="fam-title">
      {children}
    </h1>
  );
}

export function ErrorNote({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="se-alert">
      {children}
    </p>
  );
}

export function LoadError({ message, onRetry }: { message: string; onRetry: () => unknown }) {
  return (
    <div className="se-stack">
      <ErrorNote>{message}</ErrorNote>
      <div className="se-actions">
        <Button variant="secondary" onClick={() => void onRetry()}>
          Tentar de novo
        </Button>
      </div>
    </div>
  );
}

export function RoleField({ value, onChange }: { value: CareRole; onChange: (role: CareRole) => void }) {
  return (
    <fieldset className="se-fieldset">
      <legend className="se-legend">O que essa pessoa pode fazer</legend>
      <div className="se-options fam-roles">
        {ROLES.map((option) => (
          <Button key={option.value} pressed={value === option.value} onClick={() => onChange(option.value)}>
            {option.label}
          </Button>
        ))}
      </div>
      <p className="se-muted fam-hint">{ROLES.find((option) => option.value === value)?.description}</p>
    </fieldset>
  );
}

export function CodeText({ code }: { code: string }) {
  return (
    <p className="fam-code">
      <span>{code.slice(0, 4)}</span>
      <span>{code.slice(4)}</span>
    </p>
  );
}

interface ConfirmActionProps {
  title: string;
  description: string;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmAction(props: ConfirmActionProps) {
  const [trigger] = useState(() => document.activeElement);

  useEffect(() => {
    function keepFocusInside(event: KeyboardEvent) {
      if (event.key !== "Tab") return;
      const buttons = [...document.querySelectorAll<HTMLElement>(".se-dialog button")];
      const current = buttons.indexOf(document.activeElement as HTMLElement);
      const next = (current + (event.shiftKey ? -1 : 1) + buttons.length) % buttons.length;
      event.preventDefault();
      buttons[next]?.focus();
    }
    window.addEventListener("keydown", keepFocusInside);
    return () => {
      window.removeEventListener("keydown", keepFocusInside);
      if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus();
    };
  }, [trigger]);

  return <ConfirmDialog open cancelLabel="Cancelar" {...props} />;
}

function CircleIcon({ path }: { path: string }) {
  return (
    <svg
      className="se-icon"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.25}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <circle cx="12" cy="12" r="9" />
      <path d={path} />
    </svg>
  );
}

export function AttentionIcon() {
  return <CircleIcon path="M12 7v6M12 16.500v.1" />;
}

export function ClockIcon() {
  return <CircleIcon path="M12 7v5l3.500 2" />;
}
