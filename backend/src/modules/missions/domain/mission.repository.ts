import { Page } from '../../drones/domain/drone.repository';
import { Mission } from './mission';
import { MissionStatus, MissionType } from './mission.enums';
import { TimeWindow } from './time-window';

export interface MissionListFilter {
  status?: MissionStatus;
  droneId?: string;
  type?: MissionType;
  from?: Date;
  to?: Date;
}

/** PORT for mission persistence + the read queries the UI/reporting need. */
export abstract class MissionRepository {
  abstract save(mission: Mission): Promise<void>;
  abstract findById(id: string): Promise<Mission | null>;
  /** Row-locked read (SELECT … FOR UPDATE); only valid inside a transaction. */
  abstract findByIdForUpdate(id: string): Promise<Mission | null>;
  abstract list(
    filter: MissionListFilter,
    page: Page,
  ): Promise<{ items: Mission[]; total: number }>;
  abstract findByDroneId(droneId: string, limit: number): Promise<Mission[]>;

  /** Blocks retirement: any PLANNED/PRE_FLIGHT/IN_PROGRESS mission for the drone. */
  abstract hasBlockingMissionsForDrone(droneId: string): Promise<boolean>;

  /** Service-level pre-check for a friendly message; the DB constraint is the guarantee. */
  abstract overlapsExisting(
    droneId: string,
    window: TimeWindow,
    excludeMissionId?: string,
  ): Promise<boolean>;

  abstract countStartingBetween(from: Date, to: Date): Promise<number>;
  abstract findUpcoming(now: Date, limit: number): Promise<Mission[]>;
  abstract findRecent(limit: number): Promise<Mission[]>;
}
