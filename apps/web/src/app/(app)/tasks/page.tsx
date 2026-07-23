"use client";

import {
  CompleteTaskStep,
  CreateTask,
  DeleteTask,
  ListTasks,
  nextPendingStep,
  type CreateTaskInput,
  type Task,
  type TasksRepository,
} from "@seniorease/domain";
import { useEffect, useState, type FormEvent } from "react";
import { useAccessibility } from "@/accessibility/use-accessibility";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { FeedbackBanner } from "@/components/feedback-banner";
import { apiFetch } from "@/lib/api-client";

/** Formato como a API serializa datas em JSON — sempre string, nunca Date. */
type WireTask = Omit<Task, "createdAt" | "completedAt" | "reminderAt" | "steps"> & {
  createdAt: string;
  completedAt: string | null;
  reminderAt: string | null;
  steps: (Omit<Task["steps"][number], "completedAt"> & { completedAt: string | null })[];
};

function parseTask(raw: WireTask): Task {
  return {
    ...raw,
    createdAt: new Date(raw.createdAt),
    completedAt: raw.completedAt ? new Date(raw.completedAt) : null,
    reminderAt: raw.reminderAt ? new Date(raw.reminderAt) : null,
    steps: raw.steps.map((step) => ({ ...step, completedAt: step.completedAt ? new Date(step.completedAt) : null })),
  };
}

/** Adaptador HTTP do lado do cliente para a porta TasksRepository. */
class HttpTasksRepository implements TasksRepository {
  constructor(private readonly token: string) {}

  async listByOwner(_ownerId: string) {
    const raw = await apiFetch<WireTask[]>("/tasks", { token: this.token });
    return raw.map(parseTask);
  }

  async create(input: CreateTaskInput) {
    const raw = await apiFetch<WireTask>("/tasks", { method: "POST", token: this.token, body: JSON.stringify(input) });
    return parseTask(raw);
  }

  async completeStep(taskId: string, stepId: string) {
    const raw = await apiFetch<WireTask>(`/tasks/${taskId}/steps/${stepId}/complete`, { method: "PATCH", token: this.token });
    return parseTask(raw);
  }

  async delete(taskId: string) {
    await apiFetch<void>(`/tasks/${taskId}`, { method: "DELETE", token: this.token });
  }
}

export default function TasksPage() {
  const { settings } = useAccessibility();
  const [repository, setRepository] = useState<HttpTasksRepository | null>(null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [taskPendingDeletion, setTaskPendingDeletion] = useState<Task | null>(null);

  const [title, setTitle] = useState("");
  const [stepInputs, setStepInputs] = useState<string[]>([""]);
  const [reminderAt, setReminderAt] = useState("");
  const [isCreating, setIsCreating] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    const token = window.localStorage.getItem("seniorease:token");
    if (!token) {
      setIsLoading(false);
      return;
    }
    const repo = new HttpTasksRepository(token);
    setRepository(repo);
    new ListTasks(repo)
      .execute("me")
      .then(setTasks)
      .finally(() => setIsLoading(false));
  }, []);

  async function handleCreate(event: FormEvent) {
    event.preventDefault();
    if (!repository) return;
    setFormError(null);

    const cleanSteps = stepInputs.map((step) => step.trim()).filter(Boolean);
    if (title.trim().length === 0) {
      setFormError("Dê um título para a atividade.");
      return;
    }
    if (cleanSteps.length === 0) {
      setFormError("Adicione ao menos uma etapa.");
      return;
    }

    setIsCreating(true);
    try {
      const task = await new CreateTask(repository).execute({
        ownerId: "me",
        title: title.trim(),
        stepInstructions: cleanSteps,
        reminderAt: reminderAt ? new Date(reminderAt) : null,
      });
      setTasks((current) => [task, ...current]);
      setTitle("");
      setStepInputs([""]);
      setReminderAt("");
      setFeedback("Atividade criada com sucesso!");
    } catch {
      setFormError("Não foi possível criar a atividade. Tente novamente.");
    } finally {
      setIsCreating(false);
    }
  }

  async function handleCompleteStep(task: Task) {
    if (!repository) return;
    const step = nextPendingStep(task);
    if (!step) return;

    const updated = await new CompleteTaskStep(repository).execute(task.id, step.id);
    setTasks((current) => current.map((t) => (t.id === updated.id ? updated : t)));
    setFeedback(updated.status === "completed" ? `Tarefa "${updated.title}" concluída! Parabéns.` : "Passo concluído!");
  }

  function requestDelete(task: Task) {
    if (settings.requireExtraConfirmation) {
      setTaskPendingDeletion(task);
    } else {
      void confirmDelete(task);
    }
  }

  async function confirmDelete(task: Task) {
    if (!repository) return;
    await new DeleteTask(repository).execute(task.id);
    setTasks((current) => current.filter((t) => t.id !== task.id));
    setTaskPendingDeletion(null);
    setFeedback(`Atividade "${task.title}" excluída.`);
  }

  if (isLoading) return <p style={{ padding: 24 }}>Carregando suas atividades...</p>;

  const activeTasks = tasks.filter((t) => t.status !== "completed");
  const completedTasks = tasks
    .filter((t) => t.status === "completed")
    .sort((a, b) => (b.completedAt?.getTime() ?? 0) - (a.completedAt?.getTime() ?? 0));

  return (
    <main style={{ padding: "calc(var(--base-spacing) * var(--spacing-scale) * 3)", maxWidth: 720, margin: "0 auto" }}>
      <h1>Minhas Atividades</h1>

      {feedback && (
        <FeedbackBanner message={feedback} reinforced={settings.reinforcedFeedback} onDismiss={() => setFeedback(null)} />
      )}

      <section
        aria-labelledby="new-task-heading"
        style={{ margin: "24px 0", padding: 16, border: "2px solid var(--color-border)", borderRadius: 8 }}
      >
        <h2 id="new-task-heading">Nova atividade</h2>
        <form onSubmit={handleCreate} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <label htmlFor="task-title">
            Título
            <input
              id="task-title"
              type="text"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              style={{ display: "block", width: "100%", minHeight: 48, fontSize: "1em" }}
            />
          </label>

          <fieldset style={{ border: "none", padding: 0, margin: 0 }}>
            <legend>Etapas guiadas</legend>
            {stepInputs.map((step, index) => (
              <div key={index} style={{ display: "flex", gap: 8, marginBottom: 8 }}>
                <input
                  aria-label={`Etapa ${index + 1}`}
                  type="text"
                  value={step}
                  onChange={(event) =>
                    setStepInputs((current) => current.map((s, i) => (i === index ? event.target.value : s)))
                  }
                  style={{ flex: 1, minHeight: 48, fontSize: "1em" }}
                />
                {stepInputs.length > 1 && (
                  <button type="button" onClick={() => setStepInputs((current) => current.filter((_, i) => i !== index))}>
                    Remover
                  </button>
                )}
              </div>
            ))}
            <button type="button" onClick={() => setStepInputs((current) => [...current, ""])}>
              Adicionar etapa
            </button>
          </fieldset>

          <label htmlFor="task-reminder" data-advanced-only="true">
            Lembrete (opcional)
            <input
              id="task-reminder"
              type="datetime-local"
              value={reminderAt}
              onChange={(event) => setReminderAt(event.target.value)}
              style={{ display: "block", width: "100%", minHeight: 48, fontSize: "1em" }}
            />
          </label>

          {formError && (
            <p role="alert" style={{ color: "#b00020" }}>
              {formError}
            </p>
          )}

          <button type="submit" disabled={isCreating}>
            {isCreating ? "Criando..." : "Criar atividade"}
          </button>
        </form>
      </section>

      <section aria-labelledby="active-tasks-heading">
        <h2 id="active-tasks-heading">Em andamento</h2>
        {activeTasks.length === 0 && <p>Nenhuma atividade em andamento. Crie uma acima.</p>}
        <ul style={{ listStyle: "none", padding: 0, display: "flex", flexDirection: "column", gap: 16 }}>
          {activeTasks.map((task) => {
            const step = nextPendingStep(task);
            const doneCount = task.steps.filter((s) => s.completedAt !== null).length;
            return (
              <li key={task.id} style={{ border: "2px solid var(--color-border)", borderRadius: 8, padding: 16 }}>
                <h3>{task.title}</h3>
                <p>
                  Passo {Math.min(doneCount + 1, task.steps.length)} de {task.steps.length}
                </p>
                {step && <p>Próximo passo: {step.instruction}</p>}
                {task.reminderAt && <p>Lembrete: {task.reminderAt.toLocaleString("pt-BR")}</p>}
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <button type="button" onClick={() => handleCompleteStep(task)}>
                    Concluir esta etapa
                  </button>
                  <button type="button" onClick={() => requestDelete(task)}>
                    Excluir
                  </button>
                </div>
              </li>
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
        onCancel={() => setTaskPendingDeletion(null)}
        onConfirm={() => taskPendingDeletion && confirmDelete(taskPendingDeletion)}
      />
    </main>
  );
}
