import { ValidationError } from '../../../common/errors/domain-error';
import { FlightHours } from '../../drones/domain/flight-hours';
import { MissionStateMachine } from './mission-state-machine';
import { MissionStatus, MissionType } from './mission.enums';
import { TimeWindow } from './time-window';

/** Primitive-only projection for persistence. */
export interface MissionSnapshot {
  id: string;
  name: string;
  type: MissionType;
  droneId: string;
  pilotName: string;
  siteLocation: string;
  plannedStart: Date;
  plannedEnd: Date;
  status: MissionStatus;
  actualStart: Date | null;
  actualEnd: Date | null;
  flightHoursLogged: number | null;
  abortReason: string | null;
  createdAt: Date;
}

export interface ScheduleMissionParams {
  name: string;
  type: MissionType;
  droneId: string;
  pilotName: string;
  siteLocation: string;
  window: TimeWindow;
}

/**
 * Rich domain model for an inspection mission. Owns its own lifecycle: every
 * transition goes through the shared state machine, so an illegal move
 * (e.g. PLANNED → COMPLETED) is impossible regardless of caller. The drone is
 * referenced by id — Drone and Mission are separate aggregates and are only
 * coordinated together inside a single service transaction.
 */
export class Mission {
  private constructor(
    public readonly id: string,
    private _name: string,
    public readonly type: MissionType,
    public readonly droneId: string,
    private _pilotName: string,
    private _siteLocation: string,
    public readonly window: TimeWindow,
    private _status: MissionStatus,
    private _actualStart: Date | null,
    private _actualEnd: Date | null,
    private _flightHoursLogged: FlightHours | null,
    private _abortReason: string | null,
    public readonly createdAt: Date,
  ) {}

  static schedule(params: ScheduleMissionParams, now: Date): Mission {
    if (!params.name?.trim()) {
      throw new ValidationError('INVALID_MISSION_NAME', 'Mission name is required.');
    }
    if (!params.pilotName?.trim()) {
      throw new ValidationError('INVALID_PILOT_NAME', 'Pilot name is required.');
    }
    if (!params.siteLocation?.trim()) {
      throw new ValidationError('INVALID_SITE_LOCATION', 'Site location is required.');
    }
    if (!params.window.startsAtOrAfter(now)) {
      throw new ValidationError('MISSION_IN_PAST', 'A mission cannot be scheduled in the past.');
    }
    return new Mission(
      globalThis.crypto.randomUUID(),
      params.name.trim(),
      params.type,
      params.droneId,
      params.pilotName.trim(),
      params.siteLocation.trim(),
      params.window,
      MissionStatus.PLANNED,
      null,
      null,
      null,
      null,
      now,
    );
  }

  static restore(s: MissionSnapshot): Mission {
    return new Mission(
      s.id,
      s.name,
      s.type,
      s.droneId,
      s.pilotName,
      s.siteLocation,
      TimeWindow.create(s.plannedStart, s.plannedEnd),
      s.status,
      s.actualStart,
      s.actualEnd,
      s.flightHoursLogged === null ? null : FlightHours.of(s.flightHoursLogged),
      s.abortReason,
      s.createdAt,
    );
  }

  // --- queries ---
  get name(): string {
    return this._name;
  }
  get pilotName(): string {
    return this._pilotName;
  }
  get siteLocation(): string {
    return this._siteLocation;
  }
  get status(): MissionStatus {
    return this._status;
  }
  get actualStart(): Date | null {
    return this._actualStart;
  }
  get actualEnd(): Date | null {
    return this._actualEnd;
  }
  get flightHoursLogged(): FlightHours | null {
    return this._flightHoursLogged;
  }
  get abortReason(): string | null {
    return this._abortReason;
  }

  isActiveForScheduling(): boolean {
    // These are the statuses that block a drone's timeline / retirement.
    return (
      this._status === MissionStatus.PLANNED ||
      this._status === MissionStatus.PRE_FLIGHT_CHECK ||
      this._status === MissionStatus.IN_PROGRESS
    );
  }

  // --- transitions ---

  beginPreFlightCheck(): void {
    MissionStateMachine.assertTransition(this._status, MissionStatus.PRE_FLIGHT_CHECK);
    this._status = MissionStatus.PRE_FLIGHT_CHECK;
  }

  start(now: Date): void {
    MissionStateMachine.assertTransition(this._status, MissionStatus.IN_PROGRESS);
    this._status = MissionStatus.IN_PROGRESS;
    this._actualStart = now;
  }

  complete(hoursFlown: FlightHours, now: Date): void {
    MissionStateMachine.assertTransition(this._status, MissionStatus.COMPLETED);
    this._status = MissionStatus.COMPLETED;
    this._actualEnd = now;
    this._flightHoursLogged = hoursFlown;
  }

  abort(reason: string, now: Date): void {
    MissionStateMachine.assertTransition(this._status, MissionStatus.ABORTED);
    if (!reason?.trim()) {
      throw new ValidationError('ABORT_REASON_REQUIRED', 'Aborting a mission requires a reason.');
    }
    this._status = MissionStatus.ABORTED;
    this._abortReason = reason.trim();
    this._actualEnd = now;
  }

  toSnapshot(): MissionSnapshot {
    return {
      id: this.id,
      name: this._name,
      type: this.type,
      droneId: this.droneId,
      pilotName: this._pilotName,
      siteLocation: this._siteLocation,
      plannedStart: this.window.start,
      plannedEnd: this.window.end,
      status: this._status,
      actualStart: this._actualStart,
      actualEnd: this._actualEnd,
      flightHoursLogged: this._flightHoursLogged === null ? null : this._flightHoursLogged.value,
      abortReason: this._abortReason,
      createdAt: this.createdAt,
    };
  }
}
