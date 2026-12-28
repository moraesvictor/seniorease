"use client";

import { addDays, type CareDay } from "@seniorease/domain";
import { useCallback, useState } from "react";
import { Button } from "@/components/ui/Button";
import { ButtonLink } from "@/components/ui/ButtonLink";
import { Card } from "@/components/ui/Card";
import { PageContainer } from "@/components/ui/PageContainer";
import { Waiting } from "@/components/waiting";
import { careClient } from "@/modules/care/care-client";
import { DoseStatus } from "@/modules/care/family/dose-status";
import { useCaredPerson } from "@/modules/care/family/family-context";
import { formatTime } from "@/modules/care/family/format";
import { dayTitle } from "@/modules/care/family/history";
import { LoadError, PageTitle } from "@/modules/care/family/ui";
import { doseKey, withDoses } from "@/modules/care/family/use-family-day";
import { useLoaded } from "@/modules/care/family/use-loaded";

function DayDoses({ day, myUserId }: { day: CareDay; myUserId: string }) {
  if (day.doses.length === 0) return <p>Nenhum remédio neste dia.</p>;
  return (
    <Card>
      <ul className="fam-doses">
        {withDoses(day).map((item) => (
          <li key={doseKey(item.dose)} className="fam-dose">
            <strong className="fam-dose-time">{formatTime(item.dose.time)}</strong>
            <div className="fam-dose-text">
              <p className="fam-dose-name">{item.dose.name}</p>
              <p className="se-muted">{item.dose.instructions}</p>
              <DoseStatus item={item} myUserId={myUserId} />
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
}

export default function FamilyDaysPage() {
  const { person, myUserId } = useCaredPerson();
  const [chosen, setChosen] = useState<string | null>(null);
  const load = useCallback(
    async (personId: string) => {
      const today = await careClient.day(personId);
      const date = chosen ?? addDays(today.date, -1);
      return { today: today.date, day: date === today.date ? today : await careClient.day(personId, date) };
    },
    [chosen],
  );
  const { data, error, reload } = useLoaded(load);
  const date = chosen ?? data?.day.date ?? null;
  const isLoaded = data?.day.date === date;
  const isRecent = data !== null && date !== null && date >= addDays(data.today, -1);

  return (
    <PageContainer>
      <div className="se-page-intro">
        <PageTitle>Dias de {person.name}</PageTitle>
        <p className="se-lead">Veja o que foi confirmado em cada dia.</p>
      </div>

      {data && date && (
        <section className="se-section" aria-labelledby="day-heading">
          <h2 id="day-heading" aria-live="polite">
            {dayTitle(date, data.today)}
          </h2>
          <div className="se-actions">
            <Button variant="secondary" onClick={() => setChosen(addDays(date, -1))}>
              Dia anterior
            </Button>
            {date < data.today && (
              <Button variant="secondary" onClick={() => setChosen(addDays(date, 1))}>
                Dia seguinte
              </Button>
            )}
          </div>
          {isLoaded && !error && <DayDoses day={data.day} myUserId={myUserId} />}
        </section>
      )}

      {error && <LoadError message={error} onRetry={reload} />}
      {!isLoaded && !error && <Waiting label="Carregando o dia" shape="rows" />}

      <div className="se-section">
        {isLoaded && isRecent && <p>Para confirmar ou desfazer, volte para Hoje.</p>}
        {isLoaded && !isRecent && <p>Só dá para confirmar ou desfazer os remédios de hoje e de ontem.</p>}
        <div className="se-actions">
          <ButtonLink href="/family" variant="secondary">
            Voltar para Hoje
          </ButtonLink>
        </div>
      </div>
    </PageContainer>
  );
}
