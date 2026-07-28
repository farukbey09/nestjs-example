import { Drone } from '../domain/drone';
import { DroneEntity } from './drone.entity';

/** Translates between the persistence entity and the domain aggregate. */
export const DroneMapper = {
  toDomain(entity: DroneEntity): Drone {
    return Drone.restore({
      id: entity.id,
      serialNumber: entity.serialNumber,
      model: entity.model,
      status: entity.status,
      totalFlightHours: entity.totalFlightHours,
      lastMaintenanceAt: entity.lastMaintenanceAt,
      flightHoursAtLastMaintenance: entity.flightHoursAtLastMaintenance,
      nextMaintenanceDueAt: entity.nextMaintenanceDueAt,
      registeredAt: entity.registeredAt,
    });
  },

  toEntity(drone: Drone): DroneEntity {
    const s = drone.toSnapshot();
    const entity = new DroneEntity();
    entity.id = s.id;
    entity.serialNumber = s.serialNumber;
    entity.model = s.model;
    entity.status = s.status;
    entity.totalFlightHours = s.totalFlightHours;
    entity.lastMaintenanceAt = s.lastMaintenanceAt;
    entity.flightHoursAtLastMaintenance = s.flightHoursAtLastMaintenance;
    entity.nextMaintenanceDueAt = s.nextMaintenanceDueAt;
    entity.registeredAt = s.registeredAt;
    return entity;
  },
};
