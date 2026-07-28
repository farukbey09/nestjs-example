import { Mission } from '../domain/mission';
import { MissionStatus, MissionType } from '../domain/mission.enums';

export interface MissionResponse {
  id: string;
  name: string;
  type: MissionType;
  droneId: string;
  pilotName: string;
  siteLocation: string;
  plannedStart: string;
  plannedEnd: string;
  status: MissionStatus;
  actualStart: string | null;
  actualEnd: string | null;
  flightHoursLogged: number | null;
  abortReason: string | null;
  createdAt: string;
}

export function toMissionResponse(mission: Mission): MissionResponse {
  const s = mission.toSnapshot();
  return {
    id: s.id,
    name: s.name,
    type: s.type,
    droneId: s.droneId,
    pilotName: s.pilotName,
    siteLocation: s.siteLocation,
    plannedStart: s.plannedStart.toISOString(),
    plannedEnd: s.plannedEnd.toISOString(),
    status: s.status,
    actualStart: s.actualStart?.toISOString() ?? null,
    actualEnd: s.actualEnd?.toISOString() ?? null,
    flightHoursLogged: s.flightHoursLogged,
    abortReason: s.abortReason,
    createdAt: s.createdAt.toISOString(),
  };
}
