import type { Task } from "../../entities/task";
import type { CreateTaskInput, TasksRepository } from "../../ports/tasks-repository";

export class EmptyTaskTitleError extends Error {
  constructor() {
    super("A tarefa precisa de um título.");
    this.name = "EmptyTaskTitleError";
  }
}

export class NoStepsProvidedError extends Error {
  constructor() {
    super("Toda tarefa precisa de ao menos uma etapa guiada.");
    this.name = "NoStepsProvidedError";
  }
}

/**
 * Caso de uso do Organizador de Atividades. Garante, na camada de domínio —
 * não na UI — que toda tarefa nasce com etapas, o que é o que viabiliza o
 * fluxo guiado passo a passo exigido no briefing.
 */
export class CreateTask {
  constructor(private readonly tasksRepository: TasksRepository) {}

  async execute(input: CreateTaskInput): Promise<Task> {
    if (input.title.trim().length === 0) {
      throw new EmptyTaskTitleError();
    }
    if (input.stepInstructions.length === 0) {
      throw new NoStepsProvidedError();
    }

    return this.tasksRepository.create(input);
  }
}
