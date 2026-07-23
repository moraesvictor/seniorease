"use client";

import { ListTasks, nextPendingStep, type CreateTaskInput, type Task, type TasksRepository } from "@seniorease/domain";
import { useEffect, useState } from "react";
import { apiFetch } from "../../lib/api-client";

/**
 * Adaptador HTTP do lado do cliente para a porta TasksRepository.
 * Segue o mesmo padrão de apps/web/src/lib/http-profile-repository.ts.
 */
class HttpTasksRepository implements TasksRepository {
  constructor(private readonly token: string) {}

  listByOwner(_ownerId: string) {
    return apiFetch<Task[]>("/tasks", { token: this.token });
  }

  create(input: CreateTaskInput) {
    return apiFetch<Task>("/tasks", { method: "POST", token: this.token, body: JSON.stringify(input) });
  }

  completeStep(taskId: string, stepId: string) {
    return apiFetch<Task>(`/tasks/${taskId}/steps/${stepId}/complete`, { method: "PATCH", token: this.token });
  }
}

export default function TasksPage() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const token = window.localStorage.getItem("seniorease:token");
    if (!token) {
      setIsLoading(false);
      return;
    }
    const repository = new HttpTasksRepository(token);
    const useCase = new ListTasks(repository);
    useCase
      .execute("me")
      .then(setTasks)
      .finally(() => setIsLoading(false));
  }, []);

  if (isLoading) return <p>Carregando suas atividades...</p>;

  return (
    <main style={{ padding: "calc(var(--base-spacing) * var(--spacing-scale) * 3)", maxWidth: 720, margin: "0 auto" }}>
      <h1>Minhas Atividades</h1>
      {tasks.length === 0 && <p>Você ainda não tem nenhuma atividade. Que tal criar a primeira?</p>}
      <ul style={{ listStyle: "none", padding: 0, display: "flex", flexDirection: "column", gap: 16 }}>
        {tasks.map((task) => {
          const next = nextPendingStep(task);
          const doneCount = task.steps.filter((s) => s.completedAt !== null).length;
          return (
            <li key={task.id} style={{ border: "2px solid var(--color-border)", borderRadius: 8, padding: 16 }}>
              <h2>{task.title}</h2>
              <p>
                Passo {Math.min(doneCount + 1, task.steps.length)} de {task.steps.length}
                {task.status === "completed" && " — concluída! ✅"}
              </p>
              {next && <p>Próximo passo: {next.instruction}</p>}
            </li>
          );
        })}
      </ul>
    </main>
  );
}
