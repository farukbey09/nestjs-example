import { Injectable } from '@nestjs/common';
import { Clock } from '../../common/clock/clock';
import { ConflictError, NotFoundError } from '../../common/errors/domain-error';
import { Drone } from '../drones/domain/drone';
import { FlightHours } from '../drones/domain/flight-hours';
import { MaintenancePolicy } from '../drones/domain/maintenance-policy';
import { Mission } from './domain/mission';
import { MissionRepository } from './domain/mission.repository';
import { MissionUnitOfWork, MissionTxRepositories } from './domain/mission-unit-of-work';
import { TimeWindow } from './domain/time-window';
import { MissionQueryDto } from './dto/mission-query.dto';
import { ScheduleMissionDto } from './dto/schedule-mission.dto';

const UPCOMING_LIMIT = 10;
const RECENT_LIMIT = 10;

/**
 * Orchestration for the mission lifecycle. Every write that spans mission+drone
 * runs inside a Unit of Work (one transaction) and locks the affected rows, so
 * concurrent "start the same mission twice" style races are serialized. The
 * lifecycle rules themselves live on the Mission and Drone aggregates.
 */
@Injectable()
export class MissionsService {
  constructor(
    private readonly uow: MissionUnitOfWork,
    private readonly missions: MissionRepository,
    private readonly clock: Clock,
    private readonly policy: MaintenancePolicy,
  ) {}

  async schedule(dto: ScheduleMissionDto): Promise<Mission> {
    const window = TimeWindow.create(new Date(dto.plannedStart), new Date(dto.plannedEnd));
    const now = this.clock.now();

    return this.uow.execute(async ({ drones, missions }) => {
      const drone = await drones.findById(dto.droneId);
      if (!drone) {
        throw new NotFoundError('DRONE_NOT_FOUND', `Drone ${dto.droneId} not found.`);
      }
      drone.assertAssignable(now, this.policy); // AVAILABLE + not maintenance-due

      // Friendly pre-check; the EXCLUDE constraint is the real guarantee on save().
      if (await missions.overlapsExisting(dto.droneId, window)) {
        throw new ConflictError(
          'MISSION_TIME_OVERLAP',
          'The drone already has a mission overlapping this time window.',
        );
      }

      const mission = Mission.schedule(
        {
          name: dto.name,
          type: dto.type,
          droneId: dto.droneId,
          pilotName: dto.pilotName,
          siteLocation: dto.siteLocation,
          window,
        },
        now,
      );
      await missions.save(mission);
      return mission;
    });
  }

  beginPreFlightCheck(id: string): Promise<Mission> {
    return this.transition(id, (mission) => mission.beginPreFlightCheck());
  }

  /** Start → mission IN_PROGRESS and the drone starts flying (atomic, both locked). */
  start(id: string): Promise<Mission> {
    return this.withMissionAndDrone(id, (mission, drone) => {
      mission.start(this.clock.now());
      drone.startMission();
    });
  }

  /** Complete → log hours onto the drone; maintenance-due is re-derived from the new total. */
  complete(id: string, flightHours: number): Promise<Mission> {
    const hours = FlightHours.of(flightHours);
    return this.withMissionAndDrone(id, (mission, drone) => {
      mission.complete(hours, this.clock.now());
      drone.completeMission(hours);
    });
  }

  /** Abort (reason required) → the drone is freed if it was flying. */
  abort(id: string, reason: string): Promise<Mission> {
    return this.withMissionAndDrone(id, (mission, drone) => {
      mission.abort(reason, this.clock.now());
      drone.releaseFromMission();
    });
  }

  async getById(id: string): Promise<Mission> {
    const mission = await this.missions.findById(id);
    if (!mission) {
      throw new NotFoundError('MISSION_NOT_FOUND', `Mission ${id} not found.`);
    }
    return mission;
  }

  list(query: MissionQueryDto): Promise<{ items: Mission[]; total: number }> {
    return this.missions.list(
      {
        status: query.status,
        type: query.type,
        droneId: query.droneId,
        from: query.from ? new Date(query.from) : undefined,
        to: query.to ? new Date(query.to) : undefined,
      },
      { offset: query.offset, limit: query.limit },
    );
  }

  async overview(): Promise<{ upcoming: Mission[]; recent: Mission[] }> {
    const [upcoming, recent] = await Promise.all([
      this.missions.findUpcoming(this.clock.now(), UPCOMING_LIMIT),
      this.missions.findRecent(RECENT_LIMIT),
    ]);
    return { upcoming, recent };
  }

  // --- private helpers ---

  /** Transition that touches the mission only (e.g. PLANNED → PRE_FLIGHT_CHECK). */
  private transition(id: string, apply: (mission: Mission) => void): Promise<Mission> {
    return this.uow.execute(async ({ missions }) => {
      const mission = await this.loadForUpdate(missions, id);
      apply(mission);
      await missions.save(mission);
      return mission;
    });
  }

  /** Transition that touches both mission and drone, with both rows locked. */
  private withMissionAndDrone(
    id: string,
    apply: (mission: Mission, drone: Drone) => void,
  ): Promise<Mission> {
    return this.uow.execute(async ({ missions, drones }) => {
      const mission = await this.loadForUpdate(missions, id);
      const drone = await drones.findByIdForUpdate(mission.droneId);
      if (!drone) {
        throw new NotFoundError('DRONE_NOT_FOUND', `Drone ${mission.droneId} not found.`);
      }
      apply(mission, drone);
      await Promise.all([missions.save(mission), drones.save(drone)]);
      return mission;
    });
  }

  private async loadForUpdate(
    missions: MissionTxRepositories['missions'],
    id: string,
  ): Promise<Mission> {
    const mission = await missions.findByIdForUpdate(id);
    if (!mission) {
      throw new NotFoundError('MISSION_NOT_FOUND', `Mission ${id} not found.`);
    }
    return mission;
  }
}
