"use client";

import { timeZoneLabel } from "@seniorease/domain";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { ButtonLink } from "@/components/ui/ButtonLink";
import { PageContainer } from "@/components/ui/PageContainer";
import { careClient } from "@/modules/care/care-client";
import { useCaredPerson } from "@/modules/care/family/family-context";
import { browserTimeZone, CHOOSE_PLACE, sameClock, TimeZoneField } from "@/modules/care/family/time-zone-field";
import { ErrorNote, PageTitle } from "@/modules/care/family/ui";

function TimeZoneForm() {
  const { person, applyOverview, notify, explain } = useCaredPerson();
  const router = useRouter();
  const [timeZone, setTimeZone] = useState(person.timeZone);
  const [isChoosing, setIsChoosing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (isSaving) return;
    if (isChoosing) return setError(CHOOSE_PLACE);
    if (timeZone === person.timeZone) return setError("Escolha um horário diferente do atual.");
    setError(null);
    setIsSaving(true);
    try {
      applyOverview(await careClient.changeTimeZone(person.personId, timeZone));
      notify(`Horário de ${person.name} mudado para: ${timeZoneLabel(timeZone)}.`);
      router.push("/family/medications");
    } catch (cause) {
      setError(explain(cause));
      setIsSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="se-form" noValidate>
      <TimeZoneField
        question={`${person.name} está no mesmo horário que você?`}
        value={timeZone}
        isChoosing={isChoosing}
        onChange={setTimeZone}
        onChoosingChange={setIsChoosing}
      />
      <ul className="se-plain-list">
        <li>Os remédios continuam nas mesmas horas, agora pelo relógio desse lugar.</li>
        <li>O que já foi confirmado não muda.</li>
        <li>
          Se {person.name} já tomou algum remédio e falta confirmar, confirme antes de mudar. Ele pode aparecer de novo na
          hora certa de lá.
        </li>
      </ul>
      {error && <ErrorNote>{error}</ErrorNote>}
      <div className="se-actions">
        <Button type="submit" aria-disabled={isSaving}>
          {isSaving ? "Salvando..." : "Mudar horário"}
        </Button>
        <ButtonLink href="/family/medications" variant="secondary">
          Cancelar
        </ButtonLink>
      </div>
    </form>
  );
}

export default function FamilyTimeZonePage() {
  const { person, canEdit } = useCaredPerson();
  return (
    <PageContainer>
      <div className="se-page-intro">
        <PageTitle>Horário de {person.name}</PageTitle>
        <p className="se-lead">
          Hoje está assim: {timeZoneLabel(person.timeZone)}.
          {sameClock(person.timeZone, browserTimeZone()) && " É o mesmo horário que você."}
        </p>
      </div>
      {canEdit ? <TimeZoneForm /> : <p>Só quem é responsável pode mudar o horário.</p>}
    </PageContainer>
  );
}
