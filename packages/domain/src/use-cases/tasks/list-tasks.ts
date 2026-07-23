import type { Task } from "../../entities/task";
import type { TasksRepository } from "../../ports/tasks-repository";

/** Usado tanto pela lista principal de tarefas quanto pelo histórico simples de atividades. */
export class ListTasks {
  constructor(private readonly tasksRepository: TasksRepository) {}

  async execute(ownerId: string): Promise<Task[]> {
    const tasks = await this.tasksRepository.listByOwner(ownerId);
    return [...tasks].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }
}
