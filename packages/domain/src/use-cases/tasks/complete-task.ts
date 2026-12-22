import { computeTaskStatus, type Task } from "../../entities/task";
import type { TasksRepository } from "../../ports/tasks-repository";

/**
 * Marca uma etapa como concluída e devolve a tarefa atualizada. A UI, que já
 * mantém o estado anterior da tarefa em memória, é responsável por comparar
 * antes/depois e disparar o "aviso de conclusão com feedback positivo" —
 * o caso de uso não precisa duplicar essa informação que o chamador já tem.
 */
export class CompleteTaskStep {
  constructor(private readonly tasksRepository: TasksRepository) {}

  async execute(ownerId: string, taskId: string, stepId: string): Promise<Task> {
    const task = await this.tasksRepository.completeStep(ownerId, taskId, stepId);
    return { ...task, status: computeTaskStatus(task) };
  }
}
