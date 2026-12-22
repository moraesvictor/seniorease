import { describe, expect, it } from "vitest";
import type { Task } from "../../entities/task";
import type { CreateTaskInput, TasksRepository } from "../../ports/tasks-repository";
import { CreateTask, EmptyTaskTitleError, NoStepsProvidedError } from "./create-task";

class InMemoryTasksRepository implements TasksRepository {
  public tasks: Task[] = [];

  async listByOwner(ownerId: string) {
    return this.tasks.filter((task) => task.ownerId === ownerId);
  }

  async create(input: CreateTaskInput) {
    const task: Task = {
      id: `task-${this.tasks.length + 1}`,
      ownerId: input.ownerId,
      title: input.title,
      steps: input.stepInstructions.map((instruction, index) => ({
        id: `step-${index + 1}`,
        order: index,
        instruction,
        completedAt: null,
      })),
      status: "pending",
      reminderAt: input.reminderAt,
      createdAt: new Date(),
      completedAt: null,
    };
    this.tasks.push(task);
    return task;
  }

  async completeStep(_ownerId: string, taskId: string, stepId: string) {
    const task = this.tasks.find((t) => t.id === taskId);
    if (!task) throw new Error("not found");
    const step = task.steps.find((s) => s.id === stepId);
    if (step) step.completedAt = new Date();
    return task;
  }
}

describe("CreateTask", () => {
  it("cria uma tarefa com etapas guiadas", async () => {
    const repository = new InMemoryTasksRepository();
    const useCase = new CreateTask(repository);

    const task = await useCase.execute({
      ownerId: "user-1",
      title: "Tomar remédio da manhã",
      stepInstructions: ["Pegue o comprimido", "Beba um copo de água", "Marque como feito"],
      reminderAt: null,
    });

    expect(task.steps).toHaveLength(3);
    expect(task.status).toBe("pending");
  });

  it("rejeita título vazio", async () => {
    const useCase = new CreateTask(new InMemoryTasksRepository());
    await expect(
      useCase.execute({ ownerId: "user-1", title: "   ", stepInstructions: ["um passo"], reminderAt: null }),
    ).rejects.toBeInstanceOf(EmptyTaskTitleError);
  });

  it("rejeita tarefa sem nenhuma etapa", async () => {
    const useCase = new CreateTask(new InMemoryTasksRepository());
    await expect(
      useCase.execute({ ownerId: "user-1", title: "Título válido", stepInstructions: [], reminderAt: null }),
    ).rejects.toBeInstanceOf(NoStepsProvidedError);
  });
});
