import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CommonModule } from './common/common.module';
import { dataSourceOptions } from './config/data-source';
import { DronesModule } from './modules/drones/drones.module';
import { FleetHealthModule } from './modules/fleet-health/fleet-health.module';
import { MaintenanceModule } from './modules/maintenance/maintenance.module';
import { MissionsModule } from './modules/missions/missions.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    // Reuses the exact same options as the migration CLI — one source of truth.
    TypeOrmModule.forRoot(dataSourceOptions),
    CommonModule,
    DronesModule,
    MissionsModule,
    MaintenanceModule,
    FleetHealthModule,
  ],
})
export class AppModule {}
