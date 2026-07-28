import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PostgreSqlContainer, StartedPostgreSqlContainer } from '@testcontainers/postgresql';

/**
 * Boots a real Postgres in a container, runs the actual migrations against it,
 * and brings up the full Nest app wired to it. No mocking of the DB — these
 * tests exercise the exclusion constraint, transactions and locks for real.
 */
export interface IntegrationContext {
  app: INestApplication;
  container: StartedPostgreSqlContainer;
  close: () => Promise<void>;
}

export async function bootstrapIntegrationApp(): Promise<IntegrationContext> {
  const container = await new PostgreSqlContainer('postgres:16-alpine')
    .withDatabase('skyops')
    .withUsername('skyops')
    .withPassword('skyops')
    .start();

  // data-source.ts reads these at import time, so set them before importing it.
  process.env.DB_HOST = container.getHost();
  process.env.DB_PORT = String(container.getMappedPort(5432));
  process.env.DB_USER = container.getUsername();
  process.env.DB_PASSWORD = container.getPassword();
  process.env.DB_NAME = container.getDatabase();
  process.env.DB_LOGGING = 'false';

  // require (not dynamic import) so env is read now, under ts-jest's CommonJS.
  const { default: migrationDataSource } =
    require('../../src/config/data-source') as typeof import('../../src/config/data-source');
  await migrationDataSource.initialize();
  await migrationDataSource.runMigrations();
  await migrationDataSource.destroy();

  const { AppModule } = require('../../src/app.module') as typeof import('../../src/app.module');
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();

  const app = moduleRef.createNestApplication();
  app.setGlobalPrefix('api');
  app.useGlobalPipes(
    new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }),
  );
  const { GlobalExceptionFilter } =
    require('../../src/common/filters/global-exception.filter') as typeof import('../../src/common/filters/global-exception.filter');
  app.useGlobalFilters(new GlobalExceptionFilter());
  await app.init();

  return {
    app,
    container,
    close: async () => {
      await app.close();
      await container.stop();
    },
  };
}

/** A valid future ISO window, offset from now to avoid the "in the past" rule. */
export function futureWindow(dayOffset = 5, durationHours = 2): { start: string; end: string } {
  const start = new Date(Date.now() + dayOffset * 24 * 60 * 60 * 1000);
  start.setUTCHours(9, 0, 0, 0);
  const end = new Date(start.getTime() + durationHours * 60 * 60 * 1000);
  return { start: start.toISOString(), end: end.toISOString() };
}
