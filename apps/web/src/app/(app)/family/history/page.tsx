"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { PageContainer } from "@/components/ui/PageContainer";
import { careClient } from "@/modules/care/care-client";
import { useCaredPerson } from "@/modules/care/family/family-context";
import { formatInstant } from "@/modules/care/family/format";
import {
  describeEvent,
  groupByDay,
  HISTORY_FILTERS,
  matchesFilter,
  type HistoryFilter,
} from "@/modules/care/family/history";
import { ClockIcon, ErrorNote, LoadError, PageTitle } from "@/modules/care/family/ui";
import { useLoaded } from "@/modules/care/family/use-loaded";

async function loadHistory(personId: string) {
  const [{ date, timeZone }, page] = await Promise.all([careClient.day(personId), careClient.history(personId)]);
  return { ...page, today: date, timeZone };
}

export default function FamilyHistoryPage() {
  const { person, explain } = useCaredPerson();
  const { data: history, setData: setHistory, error, reload } = useLoaded(loadHistory);
  const [filter, setFilter] = useState<HistoryFilter>("all");
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [moreError, setMoreError] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const [firstNewId, setFirstNewId] = useState<string | null>(null);
  const firstNew = useRef<HTMLLIElement>(null);

  useEffect(() => {
    if (firstNewId) firstNew.current?.focus();
  }, [firstNewId]);

  async function loadMore() {
    if (isLoadingMore || !history?.nextCursor) return;
    setIsLoadingMore(true);
    setMoreError(null);
    try {
      const page = await careClient.history(person.personId, history.nextCursor);
      const known = new Set(history.events.map(({ id }) => id));
      const added = page.events.filter(({ id }) => !known.has(id));
      const visible = added.filter((event) => matchesFilter(event, filter));
      setHistory({ ...history, events: [...history.events, ...added], nextCursor: page.nextCursor });
      setFirstNewId(visible[0]?.id ?? null);
      setAnnouncement(visible.length === 0 ? "Nada deste tipo nas ações mais antigas carregadas agora." : "");
    } catch (cause) {
      setMoreError(explain(cause));
    } finally {
      setIsLoadingMore(false);
    }
  }

  const events = history?.events.filter((event) => matchesFilter(event, filter)) ?? [];
  const days = history ? groupByDay(events, history.today, history.timeZone) : [];

  return (
    <PageContainer>
      <div className="se-page-intro">
        <PageTitle>Histórico de {person.name}</PageTitle>
        <p className="se-lead">O que cada pessoa fez, do mais novo para o mais antigo.</p>
      </div>

      {error && <LoadError message={error} onRetry={reload} />}
      {!history && !error && <p role="status">Carregando o histórico...</p>}

      {history?.events.length === 0 && (
        <p>Nada no histórico ainda. Confirmações, pedidos de mais tempo e mudanças vão aparecer aqui.</p>
      )}

      {history && history.events.length > 0 && (
        <>
          <div role="group" aria-label="Mostrar no histórico" className="se-options">
            {HISTORY_FILTERS.map(({ value, label }) => (
              <Button
                key={value}
                pressed={filter === value}
                onClick={() => {
                  setFilter(value);
                  setAnnouncement("");
                }}
              >
                {label}
              </Button>
            ))}
          </div>

          {events.length === 0 && (
            <p>{history.nextCursor ? "Nada deste tipo nas ações mais novas." : "Nada deste tipo no histórico."}</p>
          )}

          {days.map((day) => (
            <section key={day.date} className="se-section" aria-labelledby={`day-${day.date}`}>
              <h2 id={`day-${day.date}`}>{day.title}</h2>
              <Card>
                <ol className="fam-doses">
                  {day.events.map((event) => (
                    <li
                      key={event.id}
                      className="fam-event"
                      tabIndex={event.id === firstNewId ? -1 : undefined}
                      ref={event.id === firstNewId ? firstNew : undefined}
                    >
                      <strong className="fam-dose-time">{formatInstant(event.at, history.timeZone)}</strong>
                      <p>
                        {event.type === "dose_snoozed" && <ClockIcon />}
                        <span>{describeEvent(event, person.name, history.timeZone)}</span>
                      </p>
                    </li>
                  ))}
                </ol>
              </Card>
            </section>
          ))}

          {moreError && <ErrorNote>{moreError}</ErrorNote>}
          <p role="status">{announcement}</p>
          {history.nextCursor && (
            <div className="se-actions">
              <Button variant="secondary" aria-disabled={isLoadingMore} onClick={() => void loadMore()}>
                {isLoadingMore ? "Carregando..." : "Ver mais"}
              </Button>
            </div>
          )}
          {!history.nextCursor && <p className="se-muted">Este é o começo do histórico.</p>}
        </>
      )}
    </PageContainer>
  );
}
