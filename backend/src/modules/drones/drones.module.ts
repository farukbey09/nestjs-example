import { Module } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { MaintenanceModule } from '../maintenance/maintenance.module';
import { MissionsModule } from '../missions/missions.module';
import { DroneRepository } from './domain/drone.repository';
import { DronesController } from './drones.controller';
import { DronesService } from './drones.service';
import { TypeOrmDroneRepository } from './infrastructure/typeorm-drone.repository';

/**
 * Binds the DroneRepository PORT to its TypeORM ADAPTER. The service is given
 * the abstract class as a token and never learns which database backs it — the
 * one place the dependency is inverted.
 */
@Module({
  imports: [MissionsModule, MaintenanceModule],
  controllers: [DronesController],
  providers: [
    DronesService,
    {
      provide: DroneRepository,
      useFactory: (dataSource: DataSource) => new TypeOrmDroneRepository(dataSource.manager),
      inject: [DataSource],
    },
  ],
  exports: [DroneRepository],
})
export class DronesModule {}
