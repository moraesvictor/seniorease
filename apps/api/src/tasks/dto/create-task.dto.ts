import { ArrayMinSize, IsArray, IsDateString, IsOptional, IsString, MinLength } from "class-validator";

export class CreateTaskDto {
  @IsString()
  @MinLength(1, { message: "A tarefa precisa de um título." })
  title!: string;

  @IsArray()
  @ArrayMinSize(1, { message: "Adicione ao menos uma etapa." })
  @IsString({ each: true })
  stepInstructions!: string[];

  @IsOptional()
  @IsDateString()
  reminderAt?: string;
}
