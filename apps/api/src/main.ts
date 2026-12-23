import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { AppModule } from "./app.module";
import { setUpHttp } from "./http-setup";

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  setUpHttp(app);

  const port = process.env.PORT ?? 3333;
  await app.listen(port);
  // eslint-disable-next-line no-console
  console.log(`SeniorEase API rodando em http://localhost:${port}`);
}

bootstrap();
