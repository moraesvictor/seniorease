"use client";

import type { CareMember, CareRole } from "@seniorease/domain";
import { useId, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { ErrorNote, RoleField, roleLabel } from "./ui";

export interface MemberChanges {
  delayMinutes: number;
  role: CareRole;
}

interface MemberCardProps {
  member: CareMember;
  number: number;
  total: number;
  isMe: boolean;
  canEdit: boolean;
  onMove: (offset: -1 | 1) => void;
  onSave: (changes: MemberChanges) => Promise<boolean>;
  onRemove: () => void;
}

function minutesText(minutes: number) {
  if (minutes === 0) return "sem espera";
  return minutes === 1 ? "1 minuto" : `${minutes} minutos`;
}

export function MemberCard({ member, number, total, isMe, canEdit, onMove, onSave, onRemove }: MemberCardProps) {
  const editorId = useId();
  const [isEditing, setIsEditing] = useState(false);
  const [minutes, setMinutes] = useState(String(member.delayMinutes));
  const [role, setRole] = useState(member.role);
  const [error, setError] = useState<string | null>(null);

  function toggleEditor() {
    setMinutes(String(member.delayMinutes));
    setRole(member.role);
    setError(null);
    setIsEditing((current) => !current);
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!/^\d+$/.test(minutes.trim())) {
      setError("Escreva a espera em minutos, só com números.");
      return;
    }
    setError(null);
    if (await onSave({ delayMinutes: Number(minutes), role })) setIsEditing(false);
  }

  return (
    <Card as="li" className="se-section">
      <div className="fam-member">
        <span className="fam-number">
          <span className="fam-hidden">Posição </span>
          {number}
        </span>
        <div className="fam-member-text">
          <h2>
            {member.name}
            {isMe && " (você)"}
          </h2>
          <p>
            {member.relationship}. {roleLabel(member.role)}
          </p>
          <p className="se-muted">Espera: {minutesText(member.delayMinutes)}</p>
        </div>
      </div>

      {(canEdit || isMe) && (
        <div className="se-actions">
          {canEdit && total > 1 && (
            <>
              <Button
                variant="secondary"
                className="fam-move"
                aria-label={`Subir ${member.name}`}
                aria-disabled={number === 1}
                onClick={() => number > 1 && onMove(-1)}
              >
                Subir
              </Button>
              <Button
                variant="secondary"
                className="fam-move"
                aria-label={`Descer ${member.name}`}
                aria-disabled={number === total}
                onClick={() => number < total && onMove(1)}
              >
                Descer
              </Button>
            </>
          )}
          {canEdit && (
            <Button
              variant="secondary"
              aria-label={`${isEditing ? "Fechar" : "Mudar"} ${member.name}`}
              aria-expanded={isEditing}
              aria-controls={isEditing ? editorId : undefined}
              onClick={toggleEditor}
            >
              {isEditing ? "Fechar" : "Mudar"}
            </Button>
          )}
          <Button
            variant="danger-quiet"
            aria-label={isMe ? undefined : `Remover ${member.name}`}
            onClick={onRemove}
          >
            {isMe ? "Sair da rede" : "Remover"}
          </Button>
        </div>
      )}

      {isEditing && canEdit && (
        <form id={editorId} onSubmit={handleSubmit} className="se-form fam-editor" noValidate>
          <Input
            label="Espera em minutos"
            type="text"
            inputMode="numeric"
            autoComplete="off"
            value={minutes}
            onChange={(event) => setMinutes(event.target.value)}
          />
          <RoleField value={role} onChange={setRole} />
          {error && <ErrorNote>{error}</ErrorNote>}
          <Button type="submit">Salvar</Button>
        </form>
      )}
    </Card>
  );
}
