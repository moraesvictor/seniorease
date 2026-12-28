"use client";

import type { Medication, MedicationInput } from "@seniorease/domain";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { PlusIcon } from "@/components/ui/icons";
import { Input } from "@/components/ui/Input";
import {
  everyDay,
  formatTimes,
  formatWeekdays,
  isEveryDay,
  normalizeMedication,
  validateMedication,
  WEEKDAYS,
} from "./format";
import { ErrorNote, focusMainHeading, PageTitle } from "./ui";

interface MedicationFormProps {
  personName: string;
  medication: Medication | null;
  onSave: (input: MedicationInput) => Promise<string | null>;
  onCancel: () => void;
}

export function MedicationForm({ personName, medication, onSave, onCancel }: MedicationFormProps) {
  const [name, setName] = useState(medication?.name ?? "");
  const [instructions, setInstructions] = useState(medication?.instructions ?? "");
  const [times, setTimes] = useState(medication?.times ?? [""]);
  const [weekdays, setWeekdays] = useState(medication?.weekdays ?? everyDay());
  const [isChoosingDays, setIsChoosingDays] = useState(!isEveryDay(weekdays));
  const [review, setReview] = useState<MedicationInput | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const isReviewing = review !== null;
  const savingRef = useRef(false);

  useEffect(() => focusMainHeading(), [isReviewing]);

  function handleReview(event: FormEvent) {
    event.preventDefault();
    const input = { name, instructions, times, weekdays };
    const problem = validateMedication(input);
    setError(problem);
    if (!problem) setReview(normalizeMedication(input));
  }

  async function save(input: MedicationInput) {
    if (savingRef.current) return;
    savingRef.current = true;
    setIsSaving(true);
    setError(null);
    setError(await onSave(input));
    savingRef.current = false;
    setIsSaving(false);
  }

  function toggleDay(day: number) {
    setWeekdays((current) => (current.includes(day) ? current.filter((other) => other !== day) : [...current, day]));
  }

  if (review) {
    return (
      <>
        <div className="se-page-intro" data-keep>
          <PageTitle>Confira antes de salvar</PageTitle>
          <p className="se-lead">Compare com a receita de {personName}.</p>
        </div>
        <Card>
          <dl className="fam-review">
            <div>
              <dt>Nome</dt>
              <dd>{review.name}</dd>
            </div>
            <div>
              <dt>Quanto tomar</dt>
              <dd>{review.instructions}</dd>
            </div>
            <div>
              <dt>Horários</dt>
              <dd>{formatTimes(review.times)}</dd>
            </div>
            <div>
              <dt>Dias</dt>
              <dd>{formatWeekdays(review.weekdays)}</dd>
            </div>
          </dl>
        </Card>
        <p>
          {medication
            ? "A mudança vale a partir de agora. O que já foi confirmado continua no histórico."
            : "Começa no próximo horário. Horários de hoje que já passaram não aparecem."}
        </p>
        {error && <ErrorNote>{error}</ErrorNote>}
        <div className="se-actions">
          <Button aria-disabled={isSaving} onClick={() => void save(review)}>
            {isSaving ? "Salvando..." : "Salvar remédio"}
          </Button>
          <Button
            variant="secondary"
            aria-disabled={isSaving}
            onClick={() => {
              if (savingRef.current) return;
              setError(null);
              setReview(null);
            }}
          >
            Voltar e corrigir
          </Button>
        </div>
      </>
    );
  }

  return (
    <>
      <PageTitle>{medication ? "Mudar remédio" : "Novo remédio"} de {personName}</PageTitle>
      <form onSubmit={handleReview} className="se-form" noValidate>
        <Input label="Nome" type="text" autoComplete="off" value={name} onChange={(event) => setName(event.target.value)} />
        <Input
          label="Quanto tomar, como está na receita"
          type="text"
          autoComplete="off"
          value={instructions}
          onChange={(event) => setInstructions(event.target.value)}
        />

        <fieldset className="se-fieldset">
          <legend className="se-legend">Horários</legend>
          <div className="se-stack">
            {times.map((time, index) => (
              <div key={index} className="se-step-row">
                <Input
                  label={`Horário ${index + 1}`}
                  type="time"
                  value={time}
                  onChange={(event) =>
                    setTimes((current) => current.map((other, i) => (i === index ? event.target.value : other)))
                  }
                />
                {times.length > 1 && (
                  <Button
                    variant="secondary"
                    aria-label={`Remover horário ${index + 1}`}
                    onClick={() => setTimes((current) => current.filter((_, i) => i !== index))}
                  >
                    Remover
                  </Button>
                )}
              </div>
            ))}
            <div className="se-actions">
              <Button variant="secondary" onClick={() => setTimes((current) => [...current, ""])}>
                <PlusIcon />
                Adicionar horário
              </Button>
            </div>
          </div>
        </fieldset>

        <fieldset className="se-fieldset">
          <legend className="se-legend">Dias</legend>
          <div className="se-stack">
            <div className="se-options">
              <Button
                pressed={!isChoosingDays}
                onClick={() => {
                  setIsChoosingDays(false);
                  setWeekdays(everyDay());
                }}
              >
                Todos os dias
              </Button>
              <Button
                pressed={isChoosingDays}
                onClick={() => {
                  if (isChoosingDays) return;
                  setIsChoosingDays(true);
                  setWeekdays([]);
                }}
              >
                Escolher dias
              </Button>
            </div>
            {isChoosingDays && (
              <div role="group" aria-label="Dias da semana" className="se-options">
                {WEEKDAYS.map((label, day) => (
                  <Button key={label} pressed={weekdays.includes(day)} onClick={() => toggleDay(day)}>
                    {label}
                  </Button>
                ))}
              </div>
            )}
          </div>
        </fieldset>

        {error && <ErrorNote>{error}</ErrorNote>}
        <div className="se-actions">
          <Button type="submit">Conferir e salvar</Button>
          <Button variant="secondary" onClick={onCancel}>
            Cancelar
          </Button>
        </div>
      </form>
    </>
  );
}
