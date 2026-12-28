import type { Task } from "../entities/task";

export interface CreateTaskInput {
  id?: string;
  ownerId: string;
  title: string;
  stepInstructions: string[];
  reminderAt: Date | null;
}

/**
 * Contrato de persistência de tarefas. Implementações: HttpTasksRepository
 * (web/mobile) e PrismaTasksRepository (api).
 */
export interface TasksRepository {
  listByOwner(ownerId: string): Promise<Task[]>;
  create(input: CreateTaskInput): Promise<Task>;
  completeStep(ownerId: string, taskId: string, stepId: string): Promise<Task>;
  delete(ownerId: string, taskId: string): Promise<void>;
}
