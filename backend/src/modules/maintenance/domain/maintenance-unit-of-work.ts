import { DroneRepository } from '../../drones/domain/drone.repository';
import { MaintenanceLogRepository } from './maintenance-log.repository';

export interface MaintenanceTxRepositories {
  drones: DroneRepository;
  maintenanceLogs: MaintenanceLogRepository;
}

/**
 * Unit of Work PORT for maintenance. Recording a service both inserts a log and
 * mutates the drone's maintenance clocks — one atomic transaction with a lock
 * on the drone row.
 */
export abstract class MaintenanceUnitOfWork {
  abstract execute<T>(work: (repos: MaintenanceTxRepositories) => Promise<T>): Promise<T>;
}
