import { Module } from "@nestjs/common";
import { PrismaModule } from "../prisma/prisma.module";
import { PrismaTasksRepository } from "./prisma-tasks.repository";
import { TasksController } from "./tasks.controller";

@Module({
  imports: [PrismaModule],
  controllers: [TasksController],
  providers: [PrismaTasksRepository],
})
export class TasksModule {}
