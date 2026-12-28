import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, UseGuards } from "@nestjs/common";
import { ListTasks } from "@seniorease/domain";
import { CurrentUser } from "../auth/current-user.decorator";
import { DeviceAllowed } from "../auth/device-allowed.decorator";
import { JwtAuthGuard } from "../auth/jwt-auth.guard";
import { CareTasksService } from "../care/care-tasks.service";
import { CareIdPipe } from "../care/care-id.pipe";
import { CareTaskDto } from "../care/dto/care-task.dto";
import { PrismaTasksRepository } from "./prisma-tasks.repository";

@Controller("tasks")
@UseGuards(JwtAuthGuard)
export class TasksController {
  private readonly listTasks: ListTasks;

  constructor(
    tasksRepository: PrismaTasksRepository,
    private readonly careTasks: CareTasksService,
  ) {
    this.listTasks = new ListTasks(tasksRepository);
  }

  @Get()
  @DeviceAllowed()
  list(@CurrentUser() user: { userId: string }) {
    return this.listTasks.execute(user.userId);
  }

  @Post()
  create(@CurrentUser() user: { userId: string }, @Body() dto: CareTaskDto) {
    return this.careTasks.create(user.userId, {
      ownerId: user.userId,
      title: dto.title,
      stepInstructions: dto.stepInstructions,
      reminderAt: dto.reminderAt ? new Date(dto.reminderAt) : null,
      attemptId: dto.attemptId,
    });
  }

  @Patch(":taskId/steps/:stepId/complete")
  @DeviceAllowed()
  completeStep(
    @CurrentUser() user: { userId: string },
    @Param("taskId", CareIdPipe) taskId: string,
    @Param("stepId", CareIdPipe) stepId: string,
  ) {
    return this.careTasks.completeStep(user.userId, taskId, stepId);
  }

  @Delete(":taskId")
  @HttpCode(204)
  async remove(@CurrentUser() user: { userId: string }, @Param("taskId", CareIdPipe) taskId: string) {
    await this.careTasks.remove(user.userId, user.userId, taskId);
  }
}
