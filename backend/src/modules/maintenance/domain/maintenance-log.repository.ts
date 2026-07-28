import { Page } from '../../drones/domain/drone.repository';
import { MaintenanceLog } from './maintenance-log';

/** PORT for maintenance-log persistence. */
export abstract class MaintenanceLogRepository {
  abstract save(log: MaintenanceLog): Promise<void>;
  abstract findByDroneId(droneId: string, limit: number): Promise<MaintenanceLog[]>;
  abstract list(page: Page): Promise<{ items: MaintenanceLog[]; total: number }>;
}
