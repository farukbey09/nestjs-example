import { Module } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { MissionRepository } from './domain/mission.repository';
import { MissionUnitOfWork } from './domain/mission-unit-of-work';
import { MissionsController } from './missions.controller';
import { MissionsService } from './missions.service';
import { TypeOrmMissionRepository } from './infrastructure/typeorm-mission.repository';
import { TypeOrmMissionUnitOfWork } from './infrastructure/typeorm-mission-unit-of-work';

@Module({
  controllers: [MissionsController],
  providers: [
    MissionsService,
    {
      provide: MissionRepository,
      useFactory: (dataSource: DataSource) => new TypeOrmMissionRepository(dataSource.manager),
      inject: [DataSource],
    },
    { provide: MissionUnitOfWork, useClass: TypeOrmMissionUnitOfWork },
  ],
  // MissionRepository is exported so the drones/fleet-health modules can read missions.
  exports: [MissionRepository],
})
export class MissionsModule {}
