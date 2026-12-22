import type { TasksRepository } from "../../ports/tasks-repository";

/**
 * Excluir uma tarefa é uma ação crítica e irreversível — a UI deve checar
 * `AccessibilitySettings.requireExtraConfirmation` e pedir confirmação
 * explícita antes de chamar este caso de uso.
 */
export class DeleteTask {
  constructor(private readonly tasksRepository: TasksRepository) {}

  async execute(ownerId: string, taskId: string): Promise<void> {
    await this.tasksRepository.delete(ownerId, taskId);
  }
}
