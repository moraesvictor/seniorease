"use client";

import { CompleteTaskStep, CreateTask, DeleteTask, ListTasks, nextPendingStep, type Task } from "@seniorease/domain";
import { useCallback, useEffect, useRef, useState } from "react";
import { useAccessibility } from "@/accessibility/use-accessibility";
import { createOrReplace } from "@/lib/attempt";
import { singleLoad } from "@/modules/care/single-load";
import { useSettled } from "@/modules/care/use-settled";
import { HttpTasksRepository } from "./http-tasks-repository";

export interface CreateTaskFields {
  title: string;
  stepInstructions: string[];
  reminderAt: Date | null;
  attemptId: string;
}

/** Lógica de dados do Organizador de Atividades: lista, cria, conclui etapas e exclui, com a confirmação extra do Painel de Personalização já aplicada. */
export function useTasks() {
  const { settings } = useAccessibility();
  const [repository, setRepository] = useState<HttpTasksRepository | null>(null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [taskPendingDeletion, setTaskPendingDeletion] = useState<Task | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [completingTaskId, setCompletingTaskId] = useState<string | null>(null);
  const isCompleting = useRef(false);
  const [loads] = useState(singleLoad);

  const load = useCallback(async () => {
    if (isCompleting.current) return;
    const token = window.localStorage.getItem("seniorease:token");
    if (!token) {
      setIsLoading(false);
      return;
    }
    const repo = new HttpTasksRepository(token);
    setRepository(repo);
    await loads.run(async (isCurrent) => {
      try {
        const loaded = await new ListTasks(repo).execute("me");
        if (!isCurrent()) return;
        setTasks(loaded);
        setLoadError(false);
      } catch {
        if (isCurrent()) setLoadError(true);
      } finally {
        if (isCurrent()) setIsLoading(false);
      }
    });
  }, [loads]);

  useEffect(() => void load(), [load]);

  const activeTasks = tasks.filter((t) => t.status !== "completed");
  const layout = [
    ...activeTasks.map((task) => [task.id, nextPendingStep(task)?.id].join()),
    feedback,
    loadError,
    actionError,
  ].join("|");
  const isSettled = useSettled(isLoading ? null : layout);
  const isLocked = completingTaskId !== null || !isSettled;

  async function createTask({ attemptId, ...fields }: CreateTaskFields) {
    if (!repository) throw new Error("Sessão não iniciada.");
    const create = () => new CreateTask(repository).execute({ id: attemptId, ownerId: "me", ...fields });
    const task = await createOrReplace(create, async (savedId) => {
      await new DeleteTask(repository).execute("me", savedId);
      return create();
    });
    setTasks((current) => [task, ...current.filter(({ id }) => id !== task.id)]);
    setFeedback("Atividade criada com sucesso!");
    return task;
  }

  async function completeStep(task: Task) {
    if (!repository || isCompleting.current || isLocked) return;
    const step = nextPendingStep(task);
    if (!step) return;

    isCompleting.current = true;
    loads.cancel();
    setCompletingTaskId(task.id);
    setActionError(null);
    try {
      const updated = await new CompleteTaskStep(repository).execute("me", task.id, step.id);
      setTasks((current) => current.map((t) => (t.id === updated.id ? updated : t)));
      setFeedback(updated.status === "completed" ? `Tarefa "${updated.title}" concluída! Parabéns.` : "Passo concluído!");
    } catch {
      setActionError("Não foi possível concluir a etapa. Tente de novo.");
    } finally {
      isCompleting.current = false;
      setCompletingTaskId(null);
    }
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
    setActionError(null);
    try {
      await new DeleteTask(repository).execute("me", task.id);
      setTasks((current) => current.filter((t) => t.id !== task.id));
      setFeedback(`Atividade "${task.title}" excluída.`);
    } catch {
      setActionError("Não foi possível excluir a atividade. Tente de novo.");
    } finally {
      setTaskPendingDeletion(null);
    }
  }

  const completedTasks = tasks
    .filter((t) => t.status === "completed")
    .sort((a, b) => (b.completedAt?.getTime() ?? 0) - (a.completedAt?.getTime() ?? 0));

  return {
    isLoading,
    loadError,
    reload: load,
    cancelLoad: loads.cancel,
    actionError,
    completingTaskId,
    isLocked,
    activeTasks,
    completedTasks,
    feedback,
    dismissFeedback: () => setFeedback(null),
    reinforcedFeedback: settings.reinforcedFeedback,
    taskPendingDeletion,
    requestDelete,
    cancelDelete: () => setTaskPendingDeletion(null),
    confirmDelete,
    completeStep,
    createTask,
  };
}
