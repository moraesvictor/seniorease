import { ConflictException, Injectable } from "@nestjs/common";
import { CompleteTaskStep, CreateTask, DeleteTask, ListTasks, type CreateTaskInput, type Task } from "@seniorease/domain";
import { PrismaTasksRepository } from "../tasks/prisma-tasks.repository";
import { alreadySaved, recordId } from "./attempt";
import { CareAccessService } from "./care-access.service";
import { CareEventsService } from "./care-events.service";

@Injectable()
export class CareTasksService {
  constructor(
    private readonly access: CareAccessService,
    private readonly events: CareEventsService,
    private readonly tasks: PrismaTasksRepository,
  ) {}

  async list(actorId: string, personId: string): Promise<Task[]> {
    await this.access.check(actorId, personId, "read");
    return new ListTasks(this.tasks).execute(personId);
  }

  async create(
    actorId: string,
    { attemptId, ...input }: Omit<CreateTaskInput, "id"> & { attemptId?: string },
  ): Promise<Task> {
    return this.access.change(actorId, input.ownerId, "manage", async (tx) => {
      const tasks = this.tasks.within(tx);
      const id = recordId(attemptId, "task", input.ownerId, actorId);
      const saved = attemptId ? await tasks.findOwned(input.ownerId, id) : null;
      if (saved && this.isSame(saved, input)) return saved;
      if (saved?.steps.some(({ completedAt }) => completedAt)) {
        throw new ConflictException("Esta atividade já tinha sido salva e já começou a ser feita. Atualize a página para ver.");
      }
      if (saved) throw alreadySaved("Esta atividade já tinha sido salva com outros dados.", { savedId: id });
      const task = await new CreateTask(tasks).execute({ id, ...input });
      await this.events.record(tx, { personId: input.ownerId, actorId }, "task_created", task.title);
      return task;
    });
  }

  private isSame(saved: Task, { title, stepInstructions, reminderAt }: Omit<CreateTaskInput, "id">): boolean {
    return (
      saved.title === title &&
      JSON.stringify(saved.steps.map(({ instruction }) => instruction)) === JSON.stringify(stepInstructions) &&
      saved.reminderAt?.getTime() === reminderAt?.getTime()
    );
  }

  async completeStep(ownerId: string, taskId: string, stepId: string): Promise<Task> {
    return this.access.change(ownerId, ownerId, "confirm", async (tx) => {
      const pending = await tx.taskStep.count({ where: { id: stepId, taskId, completedAt: null } });
      const task = await new CompleteTaskStep(this.tasks.within(tx)).execute(ownerId, taskId, stepId);
      if (pending > 0) {
        await this.events.record(tx, { personId: ownerId, actorId: ownerId }, "task_step_completed", task.title);
      }
      return task;
    });
  }

  async remove(actorId: string, personId: string, taskId: string): Promise<void> {
    await this.access.change(actorId, personId, "manage", async (tx) => {
      const task = await tx.task.findFirst({ where: { id: taskId, ownerId: personId }, select: { title: true } });
      await new DeleteTask(this.tasks.within(tx)).execute(personId, taskId);
      if (task) await this.events.record(tx, { personId, actorId }, "task_removed", task.title);
    });
  }
}
