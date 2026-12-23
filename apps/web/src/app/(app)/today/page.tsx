"use client";

import { nextPendingStep, type Dose, type DoseKey, type Task } from "@seniorease/domain";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { FeedbackBanner } from "@/components/feedback-banner";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { CheckCircleIcon } from "@/components/ui/icons";
import { PageContainer } from "@/components/ui/PageContainer";
import { CarePending } from "@/modules/care/care-pending";
import { useCare } from "@/modules/care/care-provider";
import { dateKey, firstName, formatDate, formatInstant, formatTime, joinNames } from "@/modules/care/care-text";
import { isSameDose, splitDoses, useToday } from "@/modules/care/use-today";
import { useTasks } from "@/modules/tasks/use-tasks";

const REFRESH_MS = 60_000;
const SUCCESS_MS = 60_000;

function confirmationText(dose: Dose, personId: string, timeZone: string) {
  if (!dose.confirmedBy) return "";
  const who = dose.confirmedBy.userId === personId ? "Você" : dose.confirmedBy.name;
  return `${who} confirmou às ${formatInstant(dose.confirmedBy.at, timeZone)}.`;
}

function DoseRow({ dose, detail, children }: { dose: Dose; detail?: string; children?: ReactNode }) {
  return (
    <Card as="li" className="se-section">
      <div className="pe-row">
        <span className="pe-time">{formatTime(dose.time)}</span>
        <div>
          <strong>{dose.name}</strong>
          <p className="se-muted">{detail ?? dose.instructions}</p>
        </div>
      </div>
      {children}
    </Card>
  );
}

function isForToday(task: Task, today: string, timeZone: string) {
  return task.reminderAt === null || dateKey(task.reminderAt, timeZone) <= today;
}

export default function TodayPage() {
  const care = useCare();
  const { overview, refresh } = care;
  const today = useToday(overview?.personId, refresh);
  const tasks = useTasks();
  const [justConfirmed, setJustConfirmed] = useState<DoseKey | null>(null);
  const [focusRequest, setFocusRequest] = useState(0);
  const mainHeading = useRef<HTMLHeadingElement>(null);

  const loadDay = today.load;
  const reloadTasks = tasks.reload;
  const personId = overview?.personId;
  const tasksFailed = tasks.loadError || tasks.actionError !== null;

  useEffect(() => {
    const update = () => {
      if (document.visibilityState !== "visible") return;
      if (personId) {
        void loadDay();
        reloadTasks();
      } else {
        void refresh();
      }
    };
    const interval = setInterval(update, REFRESH_MS);
    document.addEventListener("visibilitychange", update);
    window.addEventListener("online", update);
    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", update);
      window.removeEventListener("online", update);
    };
  }, [personId, loadDay, reloadTasks, refresh]);

  useEffect(() => {
    if (tasksFailed) void refresh();
  }, [tasksFailed, refresh]);

  useEffect(() => {
    if (focusRequest > 0) mainHeading.current?.focus();
  }, [focusRequest]);

  useEffect(() => {
    if (!justConfirmed) return;
    const timeout = setTimeout(() => setJustConfirmed(null), SUCCESS_MS);
    return () => clearTimeout(timeout);
  }, [justConfirmed]);

  const { day } = today;
  if (!overview || !day || tasks.isLoading) {
    return (
      <CarePending
        title="Hoje"
        error={overview ? today.loadError : care.error}
        onRetry={() => {
          void refresh();
          void loadDay();
        }}
      />
    );
  }

  const { current, waiting, later, confirmed } = splitDoses(day.doses);
  const done = justConfirmed && confirmed.find((dose) => isSameDose(dose, justConfirmed));
  const stillWaiting = done && current ? [current, ...waiting] : waiting;
  const earlier = confirmed.filter((dose) => dose !== done);
  const todayTasks = tasks.activeTasks.filter((task) => isForToday(task, day.date, day.timeZone));
  const helpers = overview.network.map((member) => firstName(member.name));
  const isMine = (dose: Dose) => dose.confirmedBy?.userId === overview.personId;

  async function handleConfirm(dose: Dose) {
    if ((await today.confirm(dose)) !== "failed") {
      setJustConfirmed(dose);
      setFocusRequest((request) => request + 1);
    }
  }

  async function handleUndo(dose: Dose) {
    if ((await today.undo(dose)) !== "failed") {
      setJustConfirmed(null);
      setFocusRequest((request) => request + 1);
    }
  }

  async function handleSnooze(dose: Dose) {
    if ((await today.snooze(dose)) === "outdated") {
      setJustConfirmed(dose);
      setFocusRequest((request) => request + 1);
    }
  }

  function handleContinue() {
    setJustConfirmed(null);
    setFocusRequest((request) => request + 1);
  }

  return (
    <PageContainer>
      <div className="se-page-intro">
        <h1>Hoje</h1>
        <p className="se-lead">{formatDate(day.date)}</p>
      </div>

      {tasks.feedback && (
        <FeedbackBanner
          message={tasks.feedback}
          reinforced={tasks.reinforcedFeedback}
          onDismiss={tasks.dismissFeedback}
        />
      )}

      {today.loadError && (
        <p role="alert" className="se-alert">
          Não foi possível atualizar agora. Esta tela pode estar atrasada.
        </p>
      )}

      {today.actionError && (
        <p role="alert" className="se-alert">
          {today.actionError}
        </p>
      )}

      {done ? (
        <section className="pe-wide" aria-labelledby="main-heading">
          <div className="pe-done">
            <CheckCircleIcon />
            <h2 id="main-heading" ref={mainHeading} tabIndex={-1}>
              {isMine(done) ? "Tudo certo!" : "Já estava confirmado"}
            </h2>
            <p>
              <strong>{done.name}</strong>
            </p>
            <p>{confirmationText(done, overview.personId, day.timeZone)}</p>
            {isMine(done) && helpers.length > 0 && (
              <p>
                {joinNames(helpers)} {helpers.length > 1 ? "podem" : "pode"} ver.
              </p>
            )}
          </div>
          {current && <Button onClick={handleContinue}>Ver o próximo remédio</Button>}
          <Button variant="secondary" disabled={today.saving !== null} onClick={() => handleUndo(done)}>
            Desfazer
          </Button>
        </section>
      ) : current ? (
        <section className="pe-now" aria-labelledby="main-heading">
          <p>
            {current.status === "now"
              ? `Agora, ${formatTime(current.time)}`
              : `Era às ${formatTime(current.time)}. Não confirmado.`}
          </p>
          <h2 id="main-heading" ref={mainHeading} tabIndex={-1}>
            {current.name}
          </h2>
          {current.instructions && <p>{current.instructions}</p>}
          {current.claimedBy && current.claimedBy.userId !== overview.personId && (
            <p>{current.claimedBy.name} avisou que vai ver isso.</p>
          )}
          <Button className="pe-take" disabled={today.saving !== null} onClick={() => handleConfirm(current)}>
            {today.saving === "confirm" ? "Salvando..." : "Já tomei"}
          </Button>
          <Button variant="secondary" className="pe-snooze" onClick={() => handleSnooze(current)}>
            Lembrar daqui a pouco
          </Button>
          <p role="status" className="pe-live pe-snoozed">
            {current.snooze &&
              `Tudo bem. Sua rede de apoio vai ver que você pediu mais tempo. Pedido feito às ${formatInstant(current.snooze.lastAt, day.timeZone)}.`}
          </p>
        </section>
      ) : (
        <Card as="section" className="se-section" aria-labelledby="main-heading">
          <h2 id="main-heading" ref={mainHeading} tabIndex={-1} className="pe-focus">
            {day.doses.length > 0 ? "Nenhum remédio para confirmar agora" : "Nenhum remédio para hoje"}
          </h2>
          {later[0] && <p>O próximo é às {formatTime(later[0].time)}.</p>}
        </Card>
      )}

      {stillWaiting.length > 0 && (
        <section className="se-section" aria-labelledby="waiting-heading">
          <h2 id="waiting-heading">Falta confirmar também</h2>
          <ul className="se-list">
            {stillWaiting.map((dose) => (
              <DoseRow
                key={`${dose.medicationId}-${dose.scheduledFor}`}
                dose={dose}
                detail={dose.status === "now" ? "Agora" : "Não confirmado"}
              />
            ))}
          </ul>
        </section>
      )}

      {later.length > 0 && (
        <section className="se-section" aria-labelledby="later-heading">
          <h2 id="later-heading">Depois</h2>
          <ul className="se-list">
            {later.map((dose) => (
              <DoseRow key={`${dose.medicationId}-${dose.scheduledFor}`} dose={dose} />
            ))}
          </ul>
        </section>
      )}

      <section className="se-section" aria-labelledby="tasks-heading">
        <h2 id="tasks-heading">Atividades de hoje</h2>
        {tasks.actionError && (
          <p role="alert" className="se-alert">
            {tasks.actionError}
          </p>
        )}
        {tasks.loadError ? (
          <>
            <p role="alert" className="se-alert">
              Não foi possível carregar suas atividades.
            </p>
            <div className="se-actions">
              <Button variant="secondary" onClick={tasks.reload}>
                Carregar atividades de novo
              </Button>
            </div>
          </>
        ) : (
          todayTasks.length === 0 && <p>Nenhuma atividade para fazer hoje.</p>
        )}
        <ul className="se-list">
          {todayTasks.map((task) => (
            <Card as="li" key={task.id} className="se-section">
              <h3 id={`task-${task.id}`}>{task.title}</h3>
              <p className="se-muted">
                Etapa {task.steps.filter((step) => step.completedAt !== null).length + 1} de {task.steps.length}
              </p>
              <p className="se-next-step">{nextPendingStep(task)?.instruction}</p>
              <Button
                variant="secondary"
                aria-describedby={`task-${task.id}`}
                disabled={tasks.completingTaskId !== null}
                onClick={() => tasks.completeStep(task)}
              >
                Concluir esta etapa
              </Button>
            </Card>
          ))}
        </ul>
      </section>

      {earlier.length > 0 && (
        <section className="se-section" aria-labelledby="confirmed-heading">
          <h2 id="confirmed-heading">Já confirmados</h2>
          <ul className="se-list">
            {earlier.map((dose) => (
              <DoseRow
                key={`${dose.medicationId}-${dose.scheduledFor}`}
                dose={dose}
                detail={confirmationText(dose, overview.personId, day.timeZone)}
              >
                <div className="se-actions">
                  <Button
                    variant="secondary"
                    disabled={today.saving !== null}
                    aria-label={`Desfazer ${dose.name}, ${formatTime(dose.time)}`}
                    onClick={() => handleUndo(dose)}
                  >
                    Desfazer
                  </Button>
                </div>
              </DoseRow>
            ))}
          </ul>
        </section>
      )}
    </PageContainer>
  );
}
