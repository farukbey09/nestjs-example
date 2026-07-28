import { Drone } from '../domain/drone';
import { DroneModel, DroneStatus } from '../domain/drone.enums';
import { MaintenancePolicy } from '../domain/maintenance-policy';

/** Outward-facing shape. Separate from entity and domain model on purpose. */
export interface DroneResponse {
  id: string;
  serialNumber: string;
  model: DroneModel;
  status: DroneStatus;
  totalFlightHours: number;
  lastMaintenanceAt: string | null;
  nextMaintenanceDueAt: string;
  maintenanceDue: boolean;
  hoursUntilMaintenance: number;
  registeredAt: string;
}

/** Presenter: enriches the domain object with derived, request-time signals. */
export function toDroneResponse(drone: Drone, now: Date, policy: MaintenancePolicy): DroneResponse {
  const s = drone.toSnapshot();
  return {
    id: s.id,
    serialNumber: s.serialNumber,
    model: s.model,
    status: s.status,
    totalFlightHours: s.totalFlightHours,
    lastMaintenanceAt: s.lastMaintenanceAt?.toISOString() ?? null,
    nextMaintenanceDueAt: s.nextMaintenanceDueAt.toISOString(),
    maintenanceDue: drone.isMaintenanceDue(now, policy),
    hoursUntilMaintenance: drone.hoursUntilMaintenance(policy),
    registeredAt: s.registeredAt.toISOString(),
  };
}
