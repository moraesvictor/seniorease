import { Injectable, NotFoundException } from "@nestjs/common";
import type { Prisma } from "@prisma/client";
import { computeTaskStatus, type CreateTaskInput, type Task, type TasksRepository } from "@seniorease/domain";
import { PrismaService } from "../prisma/prisma.service";

@Injectable()
export class PrismaTasksRepository implements TasksRepository {
  constructor(private readonly prisma: PrismaService) {}

  within(tx: Prisma.TransactionClient): PrismaTasksRepository {
    return new PrismaTasksRepository(tx as PrismaService);
  }

  async listByOwner(ownerId: string): Promise<Task[]> {
    const tasks = await this.prisma.task.findMany({
      where: { ownerId },
      include: { steps: { orderBy: { order: "asc" } } },
    });
    return tasks.map((task) => this.toDomain(task));
  }

  async findOwned(ownerId: string, id: string): Promise<Task | null> {
    const task = await this.prisma.task.findFirst({
      where: { id, ownerId },
      include: { steps: { orderBy: { order: "asc" } } },
    });
    return task && this.toDomain(task);
  }

  async create(input: CreateTaskInput): Promise<Task> {
    const task = await this.prisma.task.create({
      data: {
        id: input.id,
        ownerId: input.ownerId,
        title: input.title,
        reminderAt: input.reminderAt,
        steps: {
          create: input.stepInstructions.map((instruction, index) => ({
            order: index,
            instruction,
          })),
        },
      },
      include: { steps: { orderBy: { order: "asc" } } },
    });
    return this.toDomain(task);
  }

  async completeStep(ownerId: string, taskId: string, stepId: string): Promise<Task> {
    const owned = await this.prisma.task.findFirst({
      where: { id: taskId, ownerId, steps: { some: { id: stepId } } },
      select: { id: true },
    });
    if (!owned) throw new NotFoundException("Tarefa não encontrada.");

    await this.prisma.taskStep.updateMany({
      where: { id: stepId, completedAt: null },
      data: { completedAt: new Date() },
    });

    const task = await this.prisma.task.findUniqueOrThrow({
      where: { id: taskId },
      include: { steps: { orderBy: { order: "asc" } } },
    });

    const status = computeTaskStatus(this.toDomain(task));
    const updated = await this.prisma.task.update({
      where: { id: taskId },
      data: { status, completedAt: status === "completed" ? (task.completedAt ?? new Date()) : null },
      include: { steps: { orderBy: { order: "asc" } } },
    });

    return this.toDomain(updated);
  }

  async delete(ownerId: string, taskId: string): Promise<void> {
    const { count } = await this.prisma.task.deleteMany({ where: { id: taskId, ownerId } });
    if (count === 0) throw new NotFoundException("Tarefa não encontrada.");
  }

  private toDomain(task: {
    id: string;
    ownerId: string;
    title: string;
    status: string;
    reminderAt: Date | null;
    createdAt: Date;
    completedAt: Date | null;
    steps: { id: string; order: number; instruction: string; completedAt: Date | null }[];
  }): Task {
    return {
      id: task.id,
      ownerId: task.ownerId,
      title: task.title,
      status: task.status as Task["status"],
      reminderAt: task.reminderAt,
      createdAt: task.createdAt,
      completedAt: task.completedAt,
      steps: task.steps,
    };
  }
}
