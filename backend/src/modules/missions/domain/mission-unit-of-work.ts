import { DroneRepository } from '../../drones/domain/drone.repository';
import { MissionRepository } from './mission.repository';

export interface MissionTxRepositories {
  drones: DroneRepository;
  missions: MissionRepository;
}

/**
 * Unit of Work PORT. Mission transitions change two aggregates (mission + drone)
 * and must be atomic with a row lock on the drone. The service asks for a unit
 * of work and receives transaction-bound repositories — it still never sees
 * TypeORM. The adapter wraps `DataSource.transaction`.
 */
export abstract class MissionUnitOfWork {
  abstract execute<T>(work: (repos: MissionTxRepositories) => Promise<T>): Promise<T>;
}
