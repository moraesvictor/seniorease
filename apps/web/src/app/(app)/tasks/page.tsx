"use client";

import { nextPendingStep } from "@seniorease/domain";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { FeedbackBanner } from "@/components/feedback-banner";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { PageContainer } from "@/components/ui/PageContainer";
import { useTaskForm } from "@/modules/tasks/use-task-form";
import { useTasks } from "@/modules/tasks/use-tasks";

export default function TasksPage() {
  const {
    isLoading,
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

  if (isLoading) return <p style={{ padding: 24 }}>Carregando suas atividades...</p>;

  return (
    <PageContainer>
      <h1>Minhas Atividades</h1>

      {feedback && <FeedbackBanner message={feedback} reinforced={reinforcedFeedback} onDismiss={dismissFeedback} />}

      <Card as="section" aria-labelledby="new-task-heading" style={{ margin: "24px 0" }}>
        <h2 id="new-task-heading">Nova atividade</h2>
        <form onSubmit={form.handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <Input label="Título" type="text" value={form.title} onChange={(event) => form.setTitle(event.target.value)} />

          <fieldset style={{ border: "none", padding: 0, margin: 0 }}>
            <legend>Etapas guiadas</legend>
            {form.stepInputs.map((step, index) => (
              <div key={index} style={{ display: "flex", gap: 8, marginBottom: 8, alignItems: "flex-end" }}>
                <div style={{ flex: 1 }}>
                  <Input
                    label={`Etapa ${index + 1}`}
                    type="text"
                    value={step}
                    onChange={(event) => form.updateStep(index, event.target.value)}
                  />
                </div>
                {form.stepInputs.length > 1 && (
                  <Button variant="secondary" onClick={() => form.removeStep(index)}>
                    Remover
                  </Button>
                )}
              </div>
            ))}
            <Button variant="secondary" onClick={form.addStep}>
              Adicionar etapa
            </Button>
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
            <p role="alert" style={{ color: "var(--color-danger)" }}>
              {form.formError}
            </p>
          )}

          <Button type="submit" disabled={form.isCreating}>
            {form.isCreating ? "Criando..." : "Criar atividade"}
          </Button>
        </form>
      </Card>

      <section aria-labelledby="active-tasks-heading">
        <h2 id="active-tasks-heading">Em andamento</h2>
        {activeTasks.length === 0 && <p>Nenhuma atividade em andamento. Crie uma acima.</p>}
        <ul style={{ listStyle: "none", padding: 0, display: "flex", flexDirection: "column", gap: 16 }}>
          {activeTasks.map((task) => {
            const step = nextPendingStep(task);
            const doneCount = task.steps.filter((s) => s.completedAt !== null).length;
            return (
              <Card as="li" key={task.id}>
                <h3>{task.title}</h3>
                <p>
                  Passo {Math.min(doneCount + 1, task.steps.length)} de {task.steps.length}
                </p>
                {step && <p>Próximo passo: {step.instruction}</p>}
                {task.reminderAt && <p>Lembrete: {task.reminderAt.toLocaleString("pt-BR")}</p>}
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <Button onClick={() => completeStep(task)}>Concluir esta etapa</Button>
                  <Button variant="danger" onClick={() => requestDelete(task)}>
                    Excluir
                  </Button>
                </div>
              </Card>
            );
          })}
        </ul>
      </section>

      <section aria-labelledby="history-heading" style={{ marginTop: 32 }}>
        <h2 id="history-heading">Histórico de atividades concluídas</h2>
        {completedTasks.length === 0 && <p>Você ainda não concluiu nenhuma atividade.</p>}
        <ul style={{ listStyle: "none", padding: 0, display: "flex", flexDirection: "column", gap: 8 }}>
          {completedTasks.map((task) => (
            <li key={task.id} style={{ padding: 12, borderBottom: "1px solid var(--color-border)" }}>
              {task.title} — concluída em {task.completedAt?.toLocaleString("pt-BR")}
            </li>
          ))}
        </ul>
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
