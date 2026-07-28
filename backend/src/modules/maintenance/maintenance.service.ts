import { Injectable } from '@nestjs/common';
import { Clock } from '../../common/clock/clock';
import { NotFoundError } from '../../common/errors/domain-error';
import { FlightHours } from '../drones/domain/flight-hours';
import { MaintenancePolicy } from '../drones/domain/maintenance-policy';
import { MaintenanceLog } from './domain/maintenance-log';
import { MaintenanceLogRepository } from './domain/maintenance-log.repository';
import { MaintenanceUnitOfWork } from './domain/maintenance-unit-of-work';
import { RecordMaintenanceDto } from './dto/record-maintenance.dto';

/**
 * Recording a service is one atomic transaction: reset the drone's maintenance
 * clocks (a rule on the Drone aggregate) AND insert the log. The drone row is
 * locked so the update can't race with a concurrent mission transition.
 */
@Injectable()
export class MaintenanceService {
  constructor(
    private readonly uow: MaintenanceUnitOfWork,
    private readonly logs: MaintenanceLogRepository,
    private readonly clock: Clock,
    private readonly policy: MaintenancePolicy,
  ) {}

  async record(droneId: string, dto: RecordMaintenanceDto): Promise<MaintenanceLog> {
    const performedAt = this.clock.now();
    const hoursAtService = FlightHours.of(dto.flightHoursAtMaintenance);

    return this.uow.execute(async ({ drones, maintenanceLogs }) => {
      const drone = await drones.findByIdForUpdate(droneId);
      if (!drone) {
        throw new NotFoundError('DRONE_NOT_FOUND', `Drone ${droneId} not found.`);
      }

      // Rule + consistency check (hours-vs-actual tolerance) enforced in the aggregate.
      drone.recordMaintenance(hoursAtService, performedAt, this.policy);

      const log = MaintenanceLog.record({
        droneId,
        type: dto.type,
        technicianName: dto.technicianName,
        notes: dto.notes,
        performedAt,
        flightHoursAtMaintenance: hoursAtService,
      });

      await Promise.all([drones.save(drone), maintenanceLogs.save(log)]);
      return log;
    });
  }

  listByDrone(droneId: string, limit = 50): Promise<MaintenanceLog[]> {
    return this.logs.findByDroneId(droneId, limit);
  }
}
