import { ValidationError } from '../../../common/errors/domain-error';
import { FlightHours } from '../../drones/domain/flight-hours';
import { MaintenanceType } from './maintenance.enums';

export interface MaintenanceLogSnapshot {
  id: string;
  droneId: string;
  type: MaintenanceType;
  technicianName: string;
  notes: string | null;
  performedAt: Date;
  flightHoursAtMaintenance: number;
}

export interface RecordMaintenanceParams {
  droneId: string;
  type: MaintenanceType;
  technicianName: string;
  notes?: string | null;
  performedAt: Date;
  flightHoursAtMaintenance: FlightHours;
}

/**
 * Immutable record of a maintenance service. The *effects* of maintenance
 * (resetting the drone's clocks, status) live on the Drone aggregate; this
 * object just captures what was done. Kept as a small domain type so its
 * required fields are validated in one place.
 */
export class MaintenanceLog {
  private constructor(
    public readonly id: string,
    public readonly droneId: string,
    public readonly type: MaintenanceType,
    public readonly technicianName: string,
    public readonly notes: string | null,
    public readonly performedAt: Date,
    public readonly flightHoursAtMaintenance: FlightHours,
  ) {}

  static record(params: RecordMaintenanceParams): MaintenanceLog {
    if (!params.technicianName?.trim()) {
      throw new ValidationError('INVALID_TECHNICIAN', 'Technician name is required.');
    }
    return new MaintenanceLog(
      globalThis.crypto.randomUUID(),
      params.droneId,
      params.type,
      params.technicianName.trim(),
      params.notes?.trim() || null,
      params.performedAt,
      params.flightHoursAtMaintenance,
    );
  }

  static restore(s: MaintenanceLogSnapshot): MaintenanceLog {
    return new MaintenanceLog(
      s.id,
      s.droneId,
      s.type,
      s.technicianName,
      s.notes,
      s.performedAt,
      FlightHours.of(s.flightHoursAtMaintenance),
    );
  }

  toSnapshot(): MaintenanceLogSnapshot {
    return {
      id: this.id,
      droneId: this.droneId,
      type: this.type,
      technicianName: this.technicianName,
      notes: this.notes,
      performedAt: this.performedAt,
      flightHoursAtMaintenance: this.flightHoursAtMaintenance.value,
    };
  }
}
