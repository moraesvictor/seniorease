import { ArrayMaxSize, ArrayMinSize, IsArray, IsOptional, Length } from "class-validator";
import { IsAttempt } from "./is-attempt";
import { IsRealInstant } from "./is-real-instant";
import { Trimmed, TrimmedList } from "./text";

export class CareTaskDto {
  @Trimmed()
  @Length(1, 120, { message: "Informe o título da atividade com até 120 letras." })
  title!: string;

  @TrimmedList()
  @IsArray({ message: "Adicione ao menos uma etapa." })
  @ArrayMinSize(1, { message: "Adicione ao menos uma etapa." })
  @ArrayMaxSize(30, { message: "Use até 30 etapas." })
  @Length(1, 300, { each: true, message: "Cada etapa precisa ter de 1 a 300 letras." })
  stepInstructions!: string[];

  @IsOptional()
  @IsRealInstant({ message: "Informe uma data de lembrete válida." })
  reminderAt?: string;

  @IsAttempt()
  attemptId?: string;
}
