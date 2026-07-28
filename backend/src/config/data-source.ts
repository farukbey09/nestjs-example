import 'reflect-metadata';
import { config as loadEnv } from 'dotenv';
import { DataSource, DataSourceOptions } from 'typeorm';
import { DroneEntity } from '../modules/drones/infrastructure/drone.entity';
import { MissionEntity } from '../modules/missions/infrastructure/mission.entity';
import { MaintenanceLogEntity } from '../modules/maintenance/infrastructure/maintenance-log.entity';

loadEnv();

/**
 * Single source of truth for the TypeORM connection, shared by:
 *  - the Nest app (imported by app.module via `dataSourceOptions`)
 *  - the TypeORM CLI for migrations/seeds (default export below)
 *
 * Entities are listed explicitly (not glob-scanned) so the same config works
 * whether we run from .ts (ts-node CLI) or compiled .js (Nest runtime).
 * `synchronize` is hard-coded false — the schema is migration-managed only.
 */
export const dataSourceOptions: DataSourceOptions = {
  type: 'postgres',
  host: process.env.DB_HOST ?? 'localhost',
  port: Number(process.env.DB_PORT ?? 5432),
  username: process.env.DB_USER ?? 'skyops',
  password: process.env.DB_PASSWORD ?? 'skyops',
  database: process.env.DB_NAME ?? 'skyops',
  entities: [DroneEntity, MissionEntity, MaintenanceLogEntity],
  synchronize: false,
  logging: process.env.DB_LOGGING === 'true',
};

/**
 * The CLI DataSource additionally knows where migrations live (.ts, run via
 * ts-node). The Nest app deliberately does NOT load migrations — it never runs
 * them; `npm run migration:run` (this DataSource) is the only path that does.
 */
const dataSource = new DataSource({
  ...dataSourceOptions,
  migrations: ['src/database/migrations/*.ts'],
});
export default dataSource;
