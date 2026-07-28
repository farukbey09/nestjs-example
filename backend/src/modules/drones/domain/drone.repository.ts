import { Drone } from './drone';
import { DroneStatus } from './drone.enums';

export interface DroneListFilter {
  status?: DroneStatus;
}

export interface Page {
  offset: number;
  limit: number;
}

/**
 * PORT for drone persistence. An `abstract class` (not an `interface`) on
 * purpose: TS interfaces vanish at runtime and can't be a Nest DI token. The
 * service depends only on this — it never imports TypeORM (Dependency Inversion).
 */
export abstract class DroneRepository {
  abstract save(drone: Drone): Promise<void>;
  abstract findById(id: string): Promise<Drone | null>;
  /** Row-locked read (SELECT … FOR UPDATE); only valid inside a transaction. */
  abstract findByIdForUpdate(id: string): Promise<Drone | null>;
  abstract findBySerial(serial: string): Promise<Drone | null>;
  abstract existsBySerial(serial: string): Promise<boolean>;
  abstract list(filter: DroneListFilter, page: Page): Promise<{ items: Drone[]; total: number }>;
}
