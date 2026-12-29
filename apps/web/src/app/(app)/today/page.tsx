"use client";

import { addDays, DOSE_SOON_MINUTES, nextPendingStep, type Dose, type DoseKey, type Task } from "@seniorease/domain";
import { useEffect, useRef, useState } from "react";
import { FeedbackBanner } from "@/components/feedback-banner";
import { LoadButton } from "@/components/load-button";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { CheckCircleIcon } from "@/components/ui/icons";
import { PageContainer } from "@/components/ui/PageContainer";
import { AlarmNotice } from "@/modules/app-bridge/alarm-card";
import { useAlarmProblem } from "@/modules/app-bridge/alarm-status";
import { CarePending } from "@/modules/care/care-pending";
import { useCare } from "@/modules/care/care-provider";
import {
  atTime,
  dateKey,
  firstName,
  formatDate,
  formatInstant,
  formatTime,
  joinNames,
  ofTime,
  responsibleNames,
} from "@/modules/care/care-text";
import { isSameDose } from "@/modules/care/dose-outcome";
import { useSettled } from "@/modules/care/use-settled";
import { splitDoses, useToday } from "@/modules/care/use-today";
import { useTasks } from "@/modules/tasks/use-tasks";

const REFRESH_MS = 60_000;
const SUCCESS_MS = 60_000;
const CLOCK_TOLERANCE_MS = 60_000;

function confirmationText(dose: Dose, personId: string) {
  if (!dose.confirmedBy) return "";
  const who = dose.confirmedBy.userId === personId ? "Você" : dose.confirmedBy.name;
  return `${who} confirmou às ${formatInstant(dose.confirmedBy.at, dose.timeZone)}.`;
}

function isSnoozed({ snooze }: Dose) {
  const now = Date.now();
  return snooze !== null && now < Date.parse(snooze.until) && now > Date.parse(snooze.lastAt) - CLOCK_TOLERANCE_MS;
}

const WAITING_TEXT = { later: "Daqui a pouco", now: "Agora", unconfirmed: "Não confirmado", confirmed: "" };

const doseKey = (dose: DoseKey) => `${dose.medicationId}-${dose.scheduledFor}`;

function DoseRow({ dose, isYesterday, detail }: {
  dose: Dose;
  isYesterday: boolean;
  detail?: string;
}) {
  return (
    <Card as="li" className="se-section">
      <div className="pe-row">
        <span className="pe-time">
          {isYesterday && "Ontem, "}
          {formatTime(dose.time)}
        </span>
        <div>
          <strong>{dose.name}</strong>
          <p className="se-muted">{detail ?? dose.instructions}</p>
        </div>
      </div>
    </Card>
  );
}

function isForToday(task: Task, today: string, timeZone: string) {
  return task.reminderAt === null || dateKey(task.reminderAt, timeZone) <= today;
}

function taskMoment({ reminderAt }: Task, today: string, timeZone: string) {
  if (reminderAt === null) return null;
  const date = dateKey(reminderAt, timeZone);
  const time = formatInstant(reminderAt, timeZone);
  if (date >= today) return time;
  return `${date === addDays(today, -1) ? "Ontem" : formatDate(date)}, ${time}`;
}

function byTime(a: Task, b: Task) {
  const time = ({ reminderAt }: Task) => reminderAt?.getTime() ?? Number.MAX_SAFE_INTEGER;
  return time(a) - time(b) || a.createdAt.getTime() - b.createdAt.getTime();
}

export default function TodayPage() {
  const care = useCare();
  const { overview, refresh } = care;
  const today = useToday(overview?.personId, refresh);
  const tasks = useTasks();
  const hasAlarmProblem = useAlarmProblem();
  const [justConfirmed, setJustConfirmed] = useState<DoseKey | null>(null);
  const [focusRequest, setFocusRequest] = useState(0);
  const [endedSnooze, setEndedSnooze] = useState<string | null>(null);
  const mainHeading = useRef<HTMLHeadingElement>(null);

  const loadDay = today.load;
  const cancelDay = today.cancelLoad;
  const cancelTasks = tasks.cancelLoad;
  const reloadTasks = tasks.reload;
  const personId = overview?.personId;
  const tasksFailed = tasks.loadError || tasks.actionError !== null;

  useEffect(() => {
    const update = () => {
      if (document.visibilityState !== "visible") return;
      if (personId) {
        void loadDay();
        void reloadTasks();
      } else {
        void refresh();
      }
    };
    const restart = () => {
      cancelDay();
      cancelTasks();
      update();
    };
    const interval = setInterval(update, REFRESH_MS);
    document.addEventListener("visibilitychange", update);
    window.addEventListener("online", restart);
    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", update);
      window.removeEventListener("online", restart);
    };
  }, [personId, loadDay, reloadTasks, refresh, cancelDay, cancelTasks]);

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
  const { pending, later, confirmed } = day ? splitDoses(day) : { pending: [], later: [], confirmed: [] };
  const done = (justConfirmed && confirmed.find((dose) => isSameDose(dose, justConfirmed))) || null;
  const main = done ? null : (pending[0] ?? null);
  const isWaiting = main !== null && main.snooze?.until !== endedSnooze && isSnoozed(main);
  const waitingUntil = isWaiting ? main.snooze?.until : undefined;

  useEffect(() => {
    if (!waitingUntil) return;
    const timeout = setTimeout(() => setEndedSnooze(waitingUntil), Date.parse(waitingUntil) - Date.now());
    return () => clearTimeout(timeout);
  }, [waitingUntil]);

  const layout = [
    ...pending.map((dose) => [doseKey(dose), dose.status, dose.claimedBy?.at, dose.snooze?.count].join()),
    isWaiting,
    done && doseKey(done),
    today.loadError,
    today.actionError,
    tasks.feedback,
    hasAlarmProblem,
  ].join("|");
  const isSettled = useSettled(day && overview ? layout : null);

  if (!overview || !day || tasks.isLoading) {
    return (
      <CarePending
        title="Hoje"
        error={overview ? today.loadError : care.error}
        onRetry={() => Promise.all([refresh(), loadDay()])}
      />
    );
  }

  const waiting = pending.filter((dose) => dose !== main);
  const earlier = confirmed.filter((dose) => dose !== done);
  const todayTasks = tasks.activeTasks.filter((task) => isForToday(task, day.date, day.timeZone)).sort(byTime);
  const helpers = overview.network.map((member) => firstName(member.name));
  const whoCanUndo = responsibleNames(overview.network).map(firstName);
  const isMine = (dose: Dose) => dose.confirmedBy?.userId === overview.personId;
  const mistakeHint = whoCanUndo.length > 0 && `Se tocou sem querer, avise ${joinNames(whoCanUndo, "ou")}.`;
  const isYesterday = (dose: Dose) => Boolean(day.fromYesterday?.includes(dose));
  const isLocked = today.saving !== null || !isSettled;
  const areTasksLocked = tasks.isLocked || !isSettled;

  function takeLabel(dose: Dose) {
    if (today.saving?.action === "confirm" && isSameDose(today.saving.dose, dose)) return "Salvando...";
    if (pending.length === 1 && dose === main) return "Já tomei";
    const moment = isYesterday(dose) ? `de ontem, ${formatTime(dose.time)}` : ofTime(dose.time);
    const hasTwin = pending.some((other) => other !== dose && other.time === dose.time && isYesterday(other) === isYesterday(dose));
    return hasTwin ? `Já tomei ${dose.name} ${moment}` : `Já tomei o ${moment}`;
  }

  function momentText(dose: Dose) {
    const time = formatTime(dose.time);
    if (dose.status === "later") return `Daqui a pouco, ${atTime(dose.time)}`;
    if (dose.status === "now") return `Agora, ${time}${isYesterday(dose) ? " de ontem" : ""}`;
    return `${isYesterday(dose) ? `Ontem, ${time}` : `Era ${atTime(dose.time)}`}. Não confirmado.`;
  }

  function takeButton(dose: Dose) {
    return (
      <Button
        key={doseKey(dose)}
        className="pe-take"
        disabled={today.saving !== null}
        aria-disabled={isLocked}
        aria-describedby={`dose-${doseKey(dose)}`}
        onClick={() => handleConfirm(dose)}
      >
        {takeLabel(dose)}
      </Button>
    );
  }

  async function handleConfirm(dose: Dose) {
    if (isLocked) return;
    if ((await today.confirm(dose)) !== "failed") {
      setJustConfirmed(dose);
      setFocusRequest((request) => request + 1);
    }
  }

  async function handleSnooze(dose: Dose) {
    if (isLocked) return;
    const result = await today.snooze(dose);
    if (result === "failed") return;
    if (result === "outdated") setJustConfirmed(dose);
    setFocusRequest((request) => request + 1);
  }

  function handleContinue() {
    if (isLocked) return;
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
          <div className="pe-done" data-keep>
            <CheckCircleIcon />
            <h2 id="main-heading" ref={mainHeading} tabIndex={-1}>
              {isMine(done) ? "Tudo certo!" : "Já estava confirmado"}
            </h2>
            <p>
              <strong>{done.name}</strong>, {isYesterday(done) ? `ontem ${atTime(done.time)}` : ofTime(done.time)}
            </p>
            <p>{confirmationText(done, overview.personId)}</p>
            {isMine(done) && helpers.length > 0 && (
              <p>
                {joinNames(helpers)} {helpers.length > 1 ? "podem" : "pode"} ver.
              </p>
            )}
            {isMine(done) && mistakeHint && <p>{mistakeHint}</p>}
          </div>
          {pending.length > 0 && (
            <Button aria-disabled={isLocked} onClick={handleContinue}>
              Ver o próximo remédio
            </Button>
          )}
        </section>
      ) : main ? (
        <section className="pe-now" aria-labelledby="main-heading">
          <p>{momentText(main)}</p>
          <h2 id="main-heading" ref={mainHeading} tabIndex={-1}>
            <span id={`dose-${doseKey(main)}`}>{main.name}</span>
          </h2>
          {main.instructions && <p>{main.instructions}</p>}
          {main.claimedBy && main.claimedBy.userId !== overview.personId && (
            <p>{main.claimedBy.name} avisou que vai ver isso.</p>
          )}
          {takeButton(main)}
          {!isWaiting && main.status !== "later" && (
            <Button
              key={`snooze-${doseKey(main)}`}
              variant="secondary"
              className="pe-snooze"
              aria-disabled={isLocked}
              onClick={() => handleSnooze(main)}
            >
              Lembrar daqui a pouco
            </Button>
          )}
          <p role="status" className="pe-live pe-snoozed">
            {main.snooze &&
              `Tudo bem. Sua rede de apoio vai ver que você pediu mais tempo. Pedido feito às ${formatInstant(main.snooze.lastAt, main.timeZone)}.`}
          </p>
          {waitingUntil && <p>Se precisar de mais tempo, o botão volta às {formatInstant(waitingUntil, main.timeZone)}.</p>}
        </section>
      ) : (
        <Card as="section" className="se-section" aria-labelledby="main-heading">
          <h2 id="main-heading" ref={mainHeading} tabIndex={-1} className="pe-focus">
            {later.length + confirmed.length > 0 ? "Nenhum remédio para confirmar agora" : "Nenhum remédio para hoje"}
          </h2>
          {later[0] && (
            <p>
              O próximo é {atTime(later[0].time)}. Você pode confirmar {DOSE_SOON_MINUTES} minutos antes.
            </p>
          )}
        </Card>
      )}

      {waiting.length > 0 && (
        <section className="se-section" aria-labelledby="waiting-heading">
          <h2 id="waiting-heading">Falta confirmar também</h2>
          <ul className="se-list">
            {waiting.map((dose) => (
              <Card as="li" key={doseKey(dose)} className="se-section">
                <div className="pe-row">
                  <span className="pe-time">
                    {isYesterday(dose) && "Ontem, "}
                    {formatTime(dose.time)}
                  </span>
                  <div>
                    <strong id={`dose-${doseKey(dose)}`}>{dose.name}</strong>
                    {dose.instructions && <p>{dose.instructions}</p>}
                    <p className="se-muted">{WAITING_TEXT[dose.status]}</p>
                  </div>
                </div>
                {takeButton(dose)}
              </Card>
            ))}
          </ul>
        </section>
      )}

      <AlarmNotice />

      {later.length > 0 && (
        <section className="se-section" aria-labelledby="later-heading">
          <h2 id="later-heading">Depois</h2>
          <ul className="se-list">
            {later.map((dose) => (
              <DoseRow key={doseKey(dose)} dose={dose} isYesterday={false} />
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
              <LoadButton
                variant="secondary"
                label="Carregar atividades de novo"
                busyLabel="Carregando atividades..."
                onLoad={tasks.reload}
              />
            </div>
          </>
        ) : (
          todayTasks.length === 0 && <p>Nenhuma atividade para fazer hoje.</p>
        )}
        <ul className="se-list">
          {todayTasks.map((task) => (
            <Card as="li" key={task.id} className="se-section">
              {task.reminderAt && <p className="pe-time">{taskMoment(task, day.date, day.timeZone)}</p>}
              <h3 id={`task-${task.id}`}>{task.title}</h3>
              <p className="se-muted">
                Etapa {task.steps.filter((step) => step.completedAt !== null).length + 1} de {task.steps.length}
              </p>
              <p className="se-next-step">{nextPendingStep(task)?.instruction}</p>
              <Button
                variant="secondary"
                aria-describedby={`task-${task.id}`}
                disabled={tasks.completingTaskId !== null}
                aria-disabled={areTasksLocked}
                onClick={() => !areTasksLocked && tasks.completeStep(task)}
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
          {mistakeHint && earlier.some(isMine) && !(done && isMine(done)) && <p>{mistakeHint}</p>}
          <ul className="se-list">
            {earlier.map((dose) => (
              <DoseRow
                key={doseKey(dose)}
                dose={dose}
                isYesterday={isYesterday(dose)}
                detail={confirmationText(dose, overview.personId)}
              />
            ))}
          </ul>
        </section>
      )}
    </PageContainer>
  );
}
