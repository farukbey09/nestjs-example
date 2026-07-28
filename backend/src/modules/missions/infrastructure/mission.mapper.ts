import { Mission } from '../domain/mission';
import { MissionEntity } from './mission.entity';

export const MissionMapper = {
  toDomain(entity: MissionEntity): Mission {
    return Mission.restore({
      id: entity.id,
      name: entity.name,
      type: entity.type,
      droneId: entity.droneId,
      pilotName: entity.pilotName,
      siteLocation: entity.siteLocation,
      plannedStart: entity.plannedStart,
      plannedEnd: entity.plannedEnd,
      status: entity.status,
      actualStart: entity.actualStart,
      actualEnd: entity.actualEnd,
      flightHoursLogged: entity.flightHoursLogged,
      abortReason: entity.abortReason,
      createdAt: entity.createdAt,
    });
  },

  toEntity(mission: Mission): MissionEntity {
    const s = mission.toSnapshot();
    const entity = new MissionEntity();
    entity.id = s.id;
    entity.name = s.name;
    entity.type = s.type;
    entity.droneId = s.droneId;
    entity.pilotName = s.pilotName;
    entity.siteLocation = s.siteLocation;
    entity.plannedStart = s.plannedStart;
    entity.plannedEnd = s.plannedEnd;
    entity.status = s.status;
    entity.actualStart = s.actualStart;
    entity.actualEnd = s.actualEnd;
    entity.flightHoursLogged = s.flightHoursLogged;
    entity.abortReason = s.abortReason;
    entity.createdAt = s.createdAt;
    return entity;
  },
};
