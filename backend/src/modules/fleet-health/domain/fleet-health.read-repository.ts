import { DroneModel, DroneStatus } from '../../drones/domain/drone.enums';

export interface FleetStatusSummary {
  total: number;
  byStatus: Record<DroneStatus, number>;
  averageFlightHours: number;
}

export interface OverdueDroneRow {
  id: string;
  serialNumber: string;
  model: DroneModel;
  status: DroneStatus;
  totalFlightHours: number;
  nextMaintenanceDueAt: Date;
}

/**
 * Read-side PORT for the fleet-health report. Separate from the write
 * repositories: reporting is a query concern answered by explicit aggregate SQL,
 * not by loading aggregates. (A lightweight CQRS split — read model ≠ write model.)
 */
export abstract class FleetHealthReadRepository {
  abstract statusSummary(): Promise<FleetStatusSummary>;
  abstract overdueDrones(now: Date, intervalHours: number): Promise<OverdueDroneRow[]>;
}
