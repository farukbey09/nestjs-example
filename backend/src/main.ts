import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { GlobalExceptionFilter } from './common/filters/global-exception.filter';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  app.setGlobalPrefix('api');
  app.enableCors();

  // Validate + strip unknown fields on every request body/query.
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: false },
    }),
  );

  // One structured error shape for domain errors, HTTP errors and DB constraints.
  app.useGlobalFilters(new GlobalExceptionFilter());

  // OpenAPI schema is inferred from DTO/response types via the @nestjs/swagger
  // CLI plugin (nest-cli.json) — no manual @ApiProperty noise in domain-adjacent files.
  const swaggerConfig = new DocumentBuilder()
    .setTitle('SkyOps Mission Control API')
    .setDescription('Drone registry, mission scheduling, maintenance logging, fleet-health report')
    .setVersion('0.1.0')
    .build();
  const swaggerDocument = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('api/docs', app, swaggerDocument);

  await app.listen(process.env.PORT ?? 3000);
}
void bootstrap();
