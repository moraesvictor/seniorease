/**
 * Uma atividade do Organizador de Atividades Simplificado. Modelada como uma
 * sequência de passos para suportar o fluxo guiado exigido no briefing —
 * nunca renderizada como um formulário único e longo.
 */

export interface TaskStep {
  id: string;
  order: number;
  instruction: string;
  completedAt: Date | null;
}

export type TaskStatus = "pending" | "in-progress" | "completed";

export interface Task {
  id: string;
  ownerId: string;
  title: string;
  steps: TaskStep[];
  status: TaskStatus;
  reminderAt: Date | null;
  createdAt: Date;
  completedAt: Date | null;
}

export function computeTaskStatus(task: Pick<Task, "steps">): TaskStatus {
  const completedCount = task.steps.filter((step) => step.completedAt !== null).length;
  if (completedCount === 0) return "pending";
  if (completedCount === task.steps.length) return "completed";
  return "in-progress";
}

export function nextPendingStep(task: Pick<Task, "steps">): TaskStep | undefined {
  return [...task.steps].sort((a, b) => a.order - b.order).find((step) => step.completedAt === null);
}
