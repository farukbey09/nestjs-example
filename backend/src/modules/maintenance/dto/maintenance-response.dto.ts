import { MaintenanceLog } from '../domain/maintenance-log';
import { MaintenanceType } from '../domain/maintenance.enums';

export interface MaintenanceLogResponse {
  id: string;
  droneId: string;
  type: MaintenanceType;
  technicianName: string;
  notes: string | null;
  performedAt: string;
  flightHoursAtMaintenance: number;
}

export function toMaintenanceLogResponse(log: MaintenanceLog): MaintenanceLogResponse {
  const s = log.toSnapshot();
  return {
    id: s.id,
    droneId: s.droneId,
    type: s.type,
    technicianName: s.technicianName,
    notes: s.notes,
    performedAt: s.performedAt.toISOString(),
    flightHoursAtMaintenance: s.flightHoursAtMaintenance,
  };
}
