import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, UseGuards } from "@nestjs/common";
import { CompleteTaskStep, CreateTask, DeleteTask, ListTasks } from "@seniorease/domain";
import { CurrentUser } from "../auth/current-user.decorator";
import { JwtAuthGuard } from "../auth/jwt-auth.guard";
import { CreateTaskDto } from "./dto/create-task.dto";
import { PrismaTasksRepository } from "./prisma-tasks.repository";

@Controller("tasks")
@UseGuards(JwtAuthGuard)
export class TasksController {
  private readonly listTasks: ListTasks;
  private readonly createTask: CreateTask;
  private readonly completeTaskStep: CompleteTaskStep;
  private readonly deleteTask: DeleteTask;

  constructor(tasksRepository: PrismaTasksRepository) {
    this.listTasks = new ListTasks(tasksRepository);
    this.createTask = new CreateTask(tasksRepository);
    this.completeTaskStep = new CompleteTaskStep(tasksRepository);
    this.deleteTask = new DeleteTask(tasksRepository);
  }

  @Get()
  list(@CurrentUser() user: { userId: string }) {
    return this.listTasks.execute(user.userId);
  }

  @Post()
  create(@CurrentUser() user: { userId: string }, @Body() dto: CreateTaskDto) {
    return this.createTask.execute({
      ownerId: user.userId,
      title: dto.title,
      stepInstructions: dto.stepInstructions,
      reminderAt: dto.reminderAt ? new Date(dto.reminderAt) : null,
    });
  }

  @Patch(":taskId/steps/:stepId/complete")
  completeStep(
    @CurrentUser() user: { userId: string },
    @Param("taskId") taskId: string,
    @Param("stepId") stepId: string,
  ) {
    return this.completeTaskStep.execute(user.userId, taskId, stepId);
  }

  @Delete(":taskId")
  @HttpCode(204)
  async remove(@CurrentUser() user: { userId: string }, @Param("taskId") taskId: string) {
    await this.deleteTask.execute(user.userId, taskId);
  }
}
