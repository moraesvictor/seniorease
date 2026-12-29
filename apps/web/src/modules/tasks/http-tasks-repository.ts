import { type CreateTaskInput, type Task, type TasksRepository } from "@seniorease/domain";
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
export class HttpTasksRepository implements TasksRepository {
  constructor(private readonly token: string) {}

  async listByOwner(_ownerId: string) {
    const raw = await apiFetch<WireTask[]>("/tasks", { token: this.token });
    return raw.map(parseTask);
  }

  async create({ id: attemptId, ...input }: CreateTaskInput) {
    const raw = await apiFetch<WireTask>("/tasks", { method: "POST", token: this.token, body: JSON.stringify({ ...input, attemptId }) });
    return parseTask(raw);
  }

  async completeStep(_ownerId: string, taskId: string, stepId: string) {
    const raw = await apiFetch<WireTask>(`/tasks/${taskId}/steps/${stepId}/complete`, { method: "PATCH", token: this.token });
    return parseTask(raw);
  }

  async delete(_ownerId: string, taskId: string) {
    await apiFetch<void>(`/tasks/${taskId}`, { method: "DELETE", token: this.token });
  }
}
