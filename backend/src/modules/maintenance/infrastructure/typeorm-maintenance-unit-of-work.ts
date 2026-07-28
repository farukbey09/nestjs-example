import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import {
  MaintenanceUnitOfWork,
  MaintenanceTxRepositories,
} from '../domain/maintenance-unit-of-work';
import { TypeOrmDroneRepository } from '../../drones/infrastructure/typeorm-drone.repository';
import { TypeOrmMaintenanceLogRepository } from './typeorm-maintenance-log.repository';

/** ADAPTER: one transaction covering the drone update + the maintenance-log insert. */
@Injectable()
export class TypeOrmMaintenanceUnitOfWork extends MaintenanceUnitOfWork {
  constructor(private readonly dataSource: DataSource) {
    super();
  }

  execute<T>(work: (repos: MaintenanceTxRepositories) => Promise<T>): Promise<T> {
    return this.dataSource.transaction((manager) =>
      work({
        drones: new TypeOrmDroneRepository(manager),
        maintenanceLogs: new TypeOrmMaintenanceLogRepository(manager),
      }),
    );
  }
}
