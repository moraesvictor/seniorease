"use client";

import { Button } from "@/components/ui/Button";
import { ButtonLink } from "@/components/ui/ButtonLink";
import { Card } from "@/components/ui/Card";
import { CheckCircleIcon } from "@/components/ui/icons";
import { PageContainer } from "@/components/ui/PageContainer";
import { useCaredPerson, useFamily } from "@/modules/care/family/family-context";
import { describeActor, formatInstant, formatTime } from "@/modules/care/family/format";
import { AttentionIcon, ClockIcon, ErrorNote, LoadError, PageTitle } from "@/modules/care/family/ui";
import { doseKey, useFamilyDay, type DayDose, type DoseAction } from "@/modules/care/family/use-family-day";

interface DoseItemProps {
  item: DayDose;
  myUserId: string;
  isPending: boolean;
  onAct: (action: DoseAction, item: DayDose) => void;
}

function SetupChoices() {
  return (
    <ul className="se-list">
      <Card as="li" className="se-section">
        <h3>Cadastrar uma pessoa</h3>
        <p>Você cadastra quem vai receber ajuda e conecta o celular dela. Ela não precisa de conta nem de senha.</p>
        <div className="se-actions">
          <ButtonLink href="/family/new-person">Cadastrar uma pessoa</ButtonLink>
        </div>
      </Card>
      <Card as="li" className="se-section">
        <h3>Entrar em uma rede</h3>
        <p>Alguém da rede de apoio já mandou um código para você.</p>
        <div className="se-actions">
          <ButtonLink href="/family/join" variant="secondary">
            Entrar com um código
          </ButtonLink>
        </div>
      </Card>
    </ul>
  );
}

function DoseButton({ action, label, item, isPending, onAct }: Omit<DoseItemProps, "myUserId"> & { action: DoseAction; label: string }) {
  return (
    <Button
      variant={action === "confirm" ? "primary" : "secondary"}
      aria-label={`${label}: ${item.dose.name}, ${formatTime(item.dose.time)}`}
      aria-disabled={isPending}
      onClick={() => onAct(action, item)}
    >
      {label}
    </Button>
  );
}

function ClaimNote({ item: { dose, day }, myUserId }: Pick<DoseItemProps, "item" | "myUserId">) {
  if (!dose.claimedBy || dose.confirmedBy) return null;
  return <p>Quem vai ver isso: {describeActor(dose.claimedBy, myUserId, day.date, day.timeZone)}</p>;
}

function SnoozeNote({ item: { dose, day } }: Pick<DoseItemProps, "item">) {
  if (!dose.snooze || dose.confirmedBy) return null;
  return (
    <p className="fam-snooze">
      <ClockIcon />
      <span>
        Pediu para lembrar daqui a pouco às {formatInstant(dose.snooze.lastAt, day.timeZone)}
        {dose.snooze.count > 1 && `. Pediu ${dose.snooze.count} vezes`}
      </span>
    </p>
  );
}

function AttentionItem({ isYesterday, ...props }: DoseItemProps & { isYesterday: boolean }) {
  const { dose } = props.item;
  return (
    <li className="fam-attention">
      <h3 className="fam-attention-title">
        <AttentionIcon />
        <span>
          {isYesterday && "Ontem, "}
          {formatTime(dose.time)}, {dose.name}: {dose.status === "now" ? "está na hora" : "não confirmado"}
        </span>
      </h3>
      <SnoozeNote {...props} />
      <p>{dose.instructions}</p>
      <ClaimNote {...props} />
      <div className="se-actions">
        <DoseButton {...props} action="confirm" label="Já tomou" />
        {!dose.claimedBy && <DoseButton {...props} action="claim" label="Vou ver isso" />}
      </div>
    </li>
  );
}

function DoseStatus({ item: { dose, day }, myUserId }: Pick<DoseItemProps, "item" | "myUserId">) {
  if (dose.status === "confirmed") {
    return (
      <p className="fam-status fam-status-confirmed">
        <CheckCircleIcon />
        <span>
          Confirmado{dose.confirmedBy && ` por ${describeActor(dose.confirmedBy, myUserId, day.date, day.timeZone)}`}
        </span>
      </p>
    );
  }
  if (dose.status === "unconfirmed") {
    return (
      <p className="fam-status fam-status-unconfirmed">
        <AttentionIcon />
        <span>Não confirmado</span>
      </p>
    );
  }
  return <p className="fam-status">{dose.status === "now" ? "Está na hora" : "Mais tarde"}</p>;
}

function DoseList({ items, inAttention, ...props }: Omit<DoseItemProps, "item" | "isPending"> & {
  items: DayDose[];
  inAttention: DayDose[];
  pendingKey: string | null;
  canUndoAll: boolean;
}) {
  const highlighted = new Set(inAttention.map(({ dose }) => doseKey(dose)));
  return (
    <Card>
      <ul className="fam-doses">
        {items.map((item) => {
          const { dose } = item;
          const key = doseKey(dose);
          const shared = { item, myUserId: props.myUserId, onAct: props.onAct, isPending: props.pendingKey === key };
          const canConfirm = !highlighted.has(key) && (dose.status === "now" || dose.status === "unconfirmed");
          return (
            <li key={key} className="fam-dose">
              <strong className="fam-dose-time">{formatTime(dose.time)}</strong>
              <div className="fam-dose-text">
                <p className="fam-dose-name">{dose.name}</p>
                <p className="se-muted">{dose.instructions}</p>
                <DoseStatus {...shared} />
                {!highlighted.has(key) && <SnoozeNote {...shared} />}
                {!highlighted.has(key) && <ClaimNote {...shared} />}
              </div>
              {canConfirm && <DoseButton {...shared} action="confirm" label="Já tomou" />}
              {dose.confirmedBy && (props.canUndoAll || dose.confirmedBy.userId === props.myUserId) && <DoseButton {...shared} action="undo" label="Desfazer" />}
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

function PersonDay() {
  const { person, myUserId, canEdit } = useCaredPerson();
  const { days, today, yesterday, attention, loadError, actionError, pendingKey, refresh, act } = useFamilyDay();
  const shared = { myUserId, onAct: act };

  return (
    <PageContainer>
      <div className="se-page-intro">
        <p className="se-lead">Você ajuda</p>
        <PageTitle>{person.name}</PageTitle>
      </div>

      {loadError && <LoadError message={loadError} onRetry={refresh} />}
      {!days && !loadError && <p role="status">Carregando o dia de {person.name}...</p>}
      {actionError && <ErrorNote>{actionError}</ErrorNote>}

      {days && (
        <>
          <section className="se-section" aria-labelledby="attention-heading">
            <h2 id="attention-heading">Precisa de atenção</h2>
            {attention.length === 0 && <p>Nenhum remédio esperando confirmação agora.</p>}
            {attention.length > 0 && (
              <ul className="se-list">
                {attention.map((item) => (
                  <AttentionItem
                    key={doseKey(item.dose)}
                    {...shared}
                    item={item}
                    isYesterday={item.day.date !== days.today.date}
                    isPending={pendingKey === doseKey(item.dose)}
                  />
                ))}
              </ul>
            )}
          </section>

          <section className="se-section" aria-labelledby="today-heading">
            <h2 id="today-heading">Hoje</h2>
            {today.length > 0 && <DoseList {...shared} items={today} inAttention={attention} pendingKey={pendingKey} canUndoAll={canEdit} />}
            {today.length === 0 && <p>Nenhum remédio para hoje.</p>}
            {today.length === 0 && canEdit && (
              <div className="se-actions">
                <ButtonLink href="/family/medications" variant="secondary">
                  Cadastrar remédios
                </ButtonLink>
              </div>
            )}
          </section>

          <section className="se-section" aria-labelledby="yesterday-heading">
            <h2 id="yesterday-heading">Ontem</h2>
            {yesterday.length > 0 && (
              <DoseList {...shared} items={yesterday} inAttention={attention} pendingKey={pendingKey} canUndoAll={canEdit} />
            )}
            {yesterday.length === 0 && <p>Nenhum remédio ontem.</p>}
          </section>

          <div className="se-stack">
            <p className="se-muted">Informações das {formatInstant(days.updatedAt)}.</p>
            <div className="se-actions">
              <Button variant="secondary" onClick={() => void refresh()}>
                Atualizar agora
              </Button>
              {canEdit && (
                <ButtonLink href="/family/device" variant="secondary">
                  Celular de {person.name}
                </ButtonLink>
              )}
            </div>
          </div>

          <section className="se-section" aria-labelledby="more-heading">
            <h2 id="more-heading">Ajudar mais alguém</h2>
            <SetupChoices />
          </section>
        </>
      )}
    </PageContainer>
  );
}

function Welcome() {
  return (
    <PageContainer>
      <div className="se-page-intro">
        <PageTitle>Quem você vai ajudar?</PageTitle>
        <p className="se-lead">Você ainda não acompanha ninguém. Escolha como começar.</p>
      </div>
      <h2 className="fam-hidden">Como começar</h2>
      <SetupChoices />
    </PageContainer>
  );
}

export default function FamilyPage() {
  const { person } = useFamily();
  return person ? <PersonDay /> : <Welcome />;
}
