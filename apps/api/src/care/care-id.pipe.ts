import { Injectable, NotFoundException, type PipeTransform } from "@nestjs/common";
import { isUUID } from "class-validator";

@Injectable()
export class CareIdPipe implements PipeTransform<string, string> {
  transform(value: string): string {
    if (!isUUID(value)) throw new NotFoundException("Não encontramos o que você procura.");
    return value;
  }
}
