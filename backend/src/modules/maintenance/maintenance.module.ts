import { Module } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { MaintenanceLogRepository } from './domain/maintenance-log.repository';
import { MaintenanceUnitOfWork } from './domain/maintenance-unit-of-work';
import { MaintenanceController } from './maintenance.controller';
import { MaintenanceService } from './maintenance.service';
import { TypeOrmMaintenanceLogRepository } from './infrastructure/typeorm-maintenance-log.repository';
import { TypeOrmMaintenanceUnitOfWork } from './infrastructure/typeorm-maintenance-unit-of-work';

@Module({
  controllers: [MaintenanceController],
  providers: [
    MaintenanceService,
    {
      provide: MaintenanceLogRepository,
      useFactory: (dataSource: DataSource) =>
        new TypeOrmMaintenanceLogRepository(dataSource.manager),
      inject: [DataSource],
    },
    { provide: MaintenanceUnitOfWork, useClass: TypeOrmMaintenanceUnitOfWork },
  ],
  // Exported so the drone detail page can read a drone's maintenance history.
  exports: [MaintenanceLogRepository],
})
export class MaintenanceModule {}
