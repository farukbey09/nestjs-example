import { MaintenanceLog } from '../domain/maintenance-log';
import { MaintenanceLogEntity } from './maintenance-log.entity';

export const MaintenanceLogMapper = {
  toDomain(entity: MaintenanceLogEntity): MaintenanceLog {
    return MaintenanceLog.restore({
      id: entity.id,
      droneId: entity.droneId,
      type: entity.type,
      technicianName: entity.technicianName,
      notes: entity.notes,
      performedAt: entity.performedAt,
      flightHoursAtMaintenance: entity.flightHoursAtMaintenance,
    });
  },

  toEntity(log: MaintenanceLog): MaintenanceLogEntity {
    const s = log.toSnapshot();
    const entity = new MaintenanceLogEntity();
    entity.id = s.id;
    entity.droneId = s.droneId;
    entity.type = s.type;
    entity.technicianName = s.technicianName;
    entity.notes = s.notes;
    entity.performedAt = s.performedAt;
    entity.flightHoursAtMaintenance = s.flightHoursAtMaintenance;
    return entity;
  },
};
