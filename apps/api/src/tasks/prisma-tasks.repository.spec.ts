import { NotFoundException } from "@nestjs/common";
import type { PrismaService } from "../prisma/prisma.service";
import { PrismaTasksRepository } from "./prisma-tasks.repository";

describe("PrismaTasksRepository", () => {
  const storedTask = {
    id: "task-1",
    ownerId: "maria",
    title: "Tomar remédio",
    status: "pending",
    reminderAt: null,
    createdAt: new Date(),
    completedAt: null,
    steps: [{ id: "step-1", order: 0, instruction: "Beber água", completedAt: new Date() }],
  };

  const prisma = {
    task: {
      findFirst: jest.fn(),
      findUniqueOrThrow: jest.fn(),
      update: jest.fn(),
      deleteMany: jest.fn(),
    },
    taskStep: { update: jest.fn() },
  };
  const repository = new PrismaTasksRepository(prisma as unknown as PrismaService);

  beforeEach(() => {
    jest.resetAllMocks();
  });

  it("não conclui etapa quando a tarefa não é do usuário ou a etapa não é da tarefa", async () => {
    prisma.task.findFirst.mockResolvedValue(null);

    await expect(repository.completeStep("joao", "task-1", "step-1")).rejects.toBeInstanceOf(NotFoundException);

    expect(prisma.task.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: "task-1", ownerId: "joao", steps: { some: { id: "step-1" } } } }),
    );
    expect(prisma.taskStep.update).not.toHaveBeenCalled();
    expect(prisma.task.update).not.toHaveBeenCalled();
  });

  it("conclui a etapa da própria tarefa", async () => {
    prisma.task.findFirst.mockResolvedValue({ id: "task-1" });
    prisma.task.findUniqueOrThrow.mockResolvedValue(storedTask);
    prisma.task.update.mockResolvedValue({ ...storedTask, status: "completed" });

    const task = await repository.completeStep("maria", "task-1", "step-1");

    expect(task.status).toBe("completed");
    expect(prisma.taskStep.update).toHaveBeenCalledTimes(1);
  });

  it("não exclui tarefa de outro usuário", async () => {
    prisma.task.deleteMany.mockResolvedValue({ count: 0 });

    await expect(repository.delete("joao", "task-1")).rejects.toBeInstanceOf(NotFoundException);

    expect(prisma.task.deleteMany).toHaveBeenCalledWith({ where: { id: "task-1", ownerId: "joao" } });
  });

  it("exclui a própria tarefa", async () => {
    prisma.task.deleteMany.mockResolvedValue({ count: 1 });

    await expect(repository.delete("maria", "task-1")).resolves.toBeUndefined();
  });
});
