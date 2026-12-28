"use client";

import { nextPendingStep } from "@seniorease/domain";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { FeedbackBanner } from "@/components/feedback-banner";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { CheckCircleIcon, PlusIcon, TrashIcon } from "@/components/ui/icons";
import { Input } from "@/components/ui/Input";
import { PageContainer } from "@/components/ui/PageContainer";
import { Waiting } from "@/components/waiting";
import { useCare } from "@/modules/care/care-provider";
import { caretakerSentence } from "@/modules/care/care-text";
import { useTaskForm } from "@/modules/tasks/use-task-form";
import { useTasks } from "@/modules/tasks/use-tasks";

function formatDate(date: Date) {
  return date.toLocaleString("pt-BR", { dateStyle: "long", timeStyle: "short" });
}

export default function TasksPage() {
  const {
    isLoading,
    loadError,
    reload,
    actionError,
    completingTaskId,
    activeTasks,
    completedTasks,
    feedback,
    dismissFeedback,
    reinforcedFeedback,
    taskPendingDeletion,
    requestDelete,
    cancelDelete,
    confirmDelete,
    completeStep,
    createTask,
  } = useTasks();
  const form = useTaskForm(createTask);

  const { overview, error: careError, refresh } = useCare();
  const canChange = overview !== null && !overview.managed;

  if (isLoading || (!overview && !careError)) {
    return (
      <PageContainer>
        <h1>Minhas Atividades</h1>
        <Waiting label="Carregando suas atividades" shape="list" />
      </PageContainer>
    );
  }

  return (
    <PageContainer>
      <h1>Minhas Atividades</h1>

      {feedback && <FeedbackBanner message={feedback} reinforced={reinforcedFeedback} onDismiss={dismissFeedback} />}

      {overview?.managed && (
        <p className="se-lead">
          {caretakerSentence(overview.network, "das suas atividades")} Você vê e conclui as etapas.
        </p>
      )}

      {(loadError || !overview) && (
        <div className="se-section">
          <p role="alert" className="se-alert">
            {loadError
              ? "Não foi possível carregar suas atividades."
              : "Não foi possível carregar tudo. Por enquanto, você só pode concluir etapas."}
          </p>
          <div className="se-actions">
            <Button
              variant="secondary"
              onClick={() => {
                reload();
                void refresh();
              }}
            >
              Tentar de novo
            </Button>
          </div>
        </div>
      )}

      {actionError && (
        <p role="alert" className="se-alert">
          {actionError}
        </p>
      )}

      {canChange && (
        <Card as="section" className="se-section" aria-labelledby="new-task-heading">
          <h2 id="new-task-heading">Nova atividade</h2>
          <form onSubmit={form.handleSubmit} className="se-form">
            <Input label="Título" type="text" value={form.title} onChange={(event) => form.setTitle(event.target.value)} />

            <fieldset className="se-fieldset">
              <legend className="se-legend">Etapas guiadas</legend>
              <div className="se-stack">
                {form.stepInputs.map((step, index) => (
                  <div key={index} className="se-step-row">
                    <Input
                      label={`Etapa ${index + 1}`}
                      type="text"
                      value={step}
                      onChange={(event) => form.updateStep(index, event.target.value)}
                    />
                    {form.stepInputs.length > 1 && (
                      <Button variant="secondary" onClick={() => form.removeStep(index)}>
                        Remover
                      </Button>
                    )}
                  </div>
                ))}
                <div className="se-actions">
                  <Button variant="secondary" onClick={form.addStep}>
                    <PlusIcon />
                    Adicionar etapa
                  </Button>
                </div>
              </div>
            </fieldset>

            <div data-advanced-only="true">
              <Input
                label="Lembrete (opcional)"
                type="datetime-local"
                value={form.reminderAt}
                onChange={(event) => form.setReminderAt(event.target.value)}
              />
            </div>

            {form.formError && (
              <p role="alert" className="se-alert">
                {form.formError}
              </p>
            )}

            <Button type="submit" disabled={form.isCreating}>
              {form.isCreating ? "Criando..." : "Criar atividade"}
            </Button>
          </form>
        </Card>
      )}

      <section className="se-section" aria-labelledby="active-tasks-heading">
        <h2 id="active-tasks-heading">Em andamento</h2>
        {activeTasks.length === 0 && !loadError && (
          <p>Nenhuma atividade em andamento.{canChange && " Crie uma acima."}</p>
        )}
        <ul className="se-list">
          {activeTasks.map((task) => {
            const step = nextPendingStep(task);
            const doneCount = task.steps.filter((s) => s.completedAt !== null).length;
            return (
              <Card as="li" key={task.id} className="se-section">
                <h3>{task.title}</h3>
                <div>
                  <p className="se-muted">
                    Passo {Math.min(doneCount + 1, task.steps.length)} de {task.steps.length}
                  </p>
                  <div className="se-progress" aria-hidden="true">
                    {task.steps.map((s, index) => (
                      <span key={s.id} data-done={index < doneCount} />
                    ))}
                  </div>
                </div>
                {step && <p className="se-next-step">Próximo passo: {step.instruction}</p>}
                {task.reminderAt && <p>Lembrete: {formatDate(task.reminderAt)}</p>}
                <div className="se-actions">
                  <Button disabled={completingTaskId !== null} onClick={() => completeStep(task)}>
                    Concluir esta etapa
                  </Button>
                  {canChange && (
                    <Button variant="danger-quiet" onClick={() => requestDelete(task)}>
                      <TrashIcon />
                      Excluir
                    </Button>
                  )}
                </div>
              </Card>
            );
          })}
        </ul>
      </section>

      <section className="se-section" aria-labelledby="history-heading">
        <h2 id="history-heading">Histórico de atividades concluídas</h2>
        {completedTasks.length === 0 && !loadError && <p>Você ainda não concluiu nenhuma atividade.</p>}
        {completedTasks.length > 0 && (
          <Card>
            <ul className="se-list">
              {completedTasks.map((task) => (
                <li key={task.id} className="se-history-item">
                  <CheckCircleIcon />
                  <div>
                    <strong>{task.title}</strong>
                    {task.completedAt && <p className="se-muted">Concluída em {formatDate(task.completedAt)}</p>}
                  </div>
                </li>
              ))}
            </ul>
          </Card>
        )}
      </section>

      <ConfirmDialog
        open={taskPendingDeletion !== null}
        title="Excluir atividade"
        description={`Tem certeza que deseja excluir "${taskPendingDeletion?.title}"? Essa ação não pode ser desfeita.`}
        confirmLabel="Excluir"
        cancelLabel="Cancelar"
        onCancel={cancelDelete}
        onConfirm={() => taskPendingDeletion && confirmDelete(taskPendingDeletion)}
      />
    </PageContainer>
  );
}
