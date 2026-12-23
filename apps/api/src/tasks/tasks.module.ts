import { Module } from "@nestjs/common";
import { CareAccessModule } from "../care/care-access.module";
import { CareTasksService } from "../care/care-tasks.service";
import { PrismaModule } from "../prisma/prisma.module";
import { PrismaTasksRepository } from "./prisma-tasks.repository";
import { TasksController } from "./tasks.controller";

@Module({
  imports: [PrismaModule, CareAccessModule],
  controllers: [TasksController],
  providers: [PrismaTasksRepository, CareTasksService],
  exports: [CareTasksService],
})
export class TasksModule {}
