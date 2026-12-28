"use client";

import { timeZoneLabel, type Medication, type MedicationInput } from "@seniorease/domain";
import { useCallback, useState } from "react";
import { Button } from "@/components/ui/Button";
import { ButtonLink } from "@/components/ui/ButtonLink";
import { Card } from "@/components/ui/Card";
import { PlusIcon, TrashIcon } from "@/components/ui/icons";
import { PageContainer } from "@/components/ui/PageContainer";
import { Waiting } from "@/components/waiting";
import { createOrReplace, newAttemptId } from "@/lib/attempt";
import { careClient } from "@/modules/care/care-client";
import { useCaredPerson } from "@/modules/care/family/family-context";
import { formatTimes, formatWeekdays } from "@/modules/care/family/format";
import { MedicationForm } from "@/modules/care/family/medication-form";
import { ConfirmAction, ErrorNote, focusMainHeading, LoadError, PageTitle } from "@/modules/care/family/ui";
import { useLoaded } from "@/modules/care/family/use-loaded";

type Editing = { medication: Medication | null; attemptId: string; hasFailed?: boolean };

export default function FamilyMedicationsPage() {
  const { person, canEdit, notify, explain } = useCaredPerson();
  const { data: medications, setData: setMedications, error, reload } = useLoaded(careClient.medications);
  const [editing, setEditing] = useState<Editing | null>(null);
  const [toRemove, setToRemove] = useState<Medication | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const cancelRemoval = useCallback(() => setToRemove(null), []);

  function closeForm() {
    setEditing(null);
    requestAnimationFrame(() => focusMainHeading());
  }

  function cancelForm() {
    if (editing?.hasFailed) {
      setMedications(null);
      void reload();
    }
    closeForm();
  }

  async function save(input: MedicationInput) {
    if (!editing) return null;
    const { medication: current, attemptId } = editing;
    const update = (id: string) => careClient.updateMedication(person.personId, id, input);
    try {
      const saved = current
        ? await update(current.id)
        : await createOrReplace(() => careClient.createMedication(person.personId, { ...input, attemptId }), update);
      setMedications((list) => [...(list ?? []).filter(({ id }) => id !== current?.id && id !== saved.id), saved]);
      notify(`Remédio salvo: ${saved.name}.`);
      closeForm();
      return null;
    } catch (cause) {
      setEditing({ ...editing, hasFailed: true });
      return explain(cause);
    }
  }

  async function remove(medication: Medication) {
    setToRemove(null);
    setActionError(null);
    try {
      await careClient.removeMedication(person.personId, medication.id);
      setMedications((list) => list?.filter(({ id }) => id !== medication.id) ?? null);
      notify(`Remédio removido: ${medication.name}.`);
      focusMainHeading({ preventScroll: true });
    } catch (cause) {
      setActionError(explain(cause));
    }
  }

  function openForm(medication: Medication | null) {
    setActionError(null);
    setEditing({ medication, attemptId: newAttemptId() });
  }

  if (editing && canEdit) {
    return (
      <PageContainer>
        <MedicationForm personName={person.name} medication={editing.medication} onSave={save} onCancel={cancelForm} />
      </PageContainer>
    );
  }

  const sorted = [...(medications ?? [])].sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));

  return (
    <PageContainer>
      <div className="se-page-intro">
        <PageTitle>Remédios de {person.name}</PageTitle>
        <p className="se-lead">
          {canEdit
            ? "Cadastre como está na receita. Em caso de dúvida, fale com quem receitou."
            : "Só quem é responsável pode cadastrar ou mudar remédios."}
        </p>
      </div>

      {error && <LoadError message={error} onRetry={reload} />}
      {actionError && <ErrorNote>{actionError}</ErrorNote>}
      {!medications && !error && <Waiting label="Carregando remédios" shape="list" />}

      {medications && canEdit && (
        <div className="se-actions">
          <Button onClick={() => openForm(null)}>
            <PlusIcon />
            Adicionar remédio
          </Button>
        </div>
      )}
      {medications?.length === 0 && <p>Nenhum remédio cadastrado.</p>}

      {medications && (
        <div className="se-stack">
          <p>
            As horas seguem o relógio de {person.name}: <strong>{timeZoneLabel(person.timeZone)}</strong>.
          </p>
          {canEdit && (
            <div className="se-actions">
              <ButtonLink href="/family/time-zone" variant="secondary">
                Mudar o horário do lugar
              </ButtonLink>
            </div>
          )}
        </div>
      )}

      {sorted.length > 0 && (
        <ul className="se-list">
          {sorted.map((medication) => (
            <Card as="li" key={medication.id} className="se-section">
              <h2>{medication.name}</h2>
              <div>
                <p>{medication.instructions}</p>
                <p>
                  <strong>{formatTimes(medication.times)}</strong>
                </p>
                <p className="se-muted">{formatWeekdays(medication.weekdays)}</p>
              </div>
              {canEdit && (
                <div className="se-actions">
                  <Button variant="secondary" aria-label={`Mudar ${medication.name}`} onClick={() => openForm(medication)}>
                    Mudar
                  </Button>
                  <Button
                    variant="danger-quiet"
                    aria-label={`Remover ${medication.name}`}
                    onClick={() => setToRemove(medication)}
                  >
                    <TrashIcon />
                    Remover
                  </Button>
                </div>
              )}
            </Card>
          ))}
        </ul>
      )}

      {toRemove && (
        <ConfirmAction
          title="Remover remédio"
          description={`Remover ${toRemove.name} da lista de ${person.name}? As doses de hoje sem confirmação saem da tela. O que já foi confirmado continua no histórico.`}
          confirmLabel="Remover"
          onConfirm={() => void remove(toRemove)}
          onCancel={cancelRemoval}
        />
      )}
    </PageContainer>
  );
}
