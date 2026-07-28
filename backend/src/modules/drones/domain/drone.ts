import { ConflictError, RuleViolationError } from '../../../common/errors/domain-error';
import { DroneModel, DroneStatus } from './drone.enums';
import { FlightHours } from './flight-hours';
import { MaintenancePolicy } from './maintenance-policy';
import { SerialNumber } from './serial-number';

/** Plain, primitive-only projection used by the mapper to persist/rebuild a Drone. */
export interface DroneSnapshot {
  id: string;
  serialNumber: string;
  model: DroneModel;
  status: DroneStatus;
  totalFlightHours: number;
  lastMaintenanceAt: Date | null;
  flightHoursAtLastMaintenance: number;
  nextMaintenanceDueAt: Date;
  registeredAt: Date;
}

/** How far reported maintenance hours may drift from the drone's actual total. */
const MAINTENANCE_HOURS_TOLERANCE = 1;

/**
 * Rich domain model. All fleet rules live *inside* this class — the service only
 * orchestrates. State changes go through intention-revealing methods
 * (`startMission()`, `retire()`), never by assigning `status` from outside:
 * tell, don't ask. An instance can only exist in a valid state (see `register`).
 */
export class Drone {
  private constructor(
    public readonly id: string,
    public readonly serialNumber: SerialNumber,
    public readonly model: DroneModel,
    private _status: DroneStatus,
    private _totalFlightHours: FlightHours,
    private _lastMaintenanceAt: Date | null,
    private _flightHoursAtLastMaintenance: FlightHours,
    private _nextMaintenanceDueAt: Date,
    public readonly registeredAt: Date,
  ) {}

  /** Register a brand-new drone: AVAILABLE, zero hours, first maintenance clock started. */
  static register(
    params: { serialNumber: SerialNumber; model: DroneModel; registeredAt: Date },
    policy: MaintenancePolicy,
  ): Drone {
    return new Drone(
      globalThis.crypto.randomUUID(),
      params.serialNumber,
      params.model,
      DroneStatus.AVAILABLE,
      FlightHours.ZERO,
      null,
      FlightHours.ZERO,
      policy.nextDueDate(params.registeredAt),
      params.registeredAt,
    );
  }

  /** Rebuild from persisted state — no rules re-run. For the mapper only. */
  static restore(s: DroneSnapshot): Drone {
    return new Drone(
      s.id,
      SerialNumber.create(s.serialNumber),
      s.model,
      s.status,
      FlightHours.of(s.totalFlightHours),
      s.lastMaintenanceAt,
      FlightHours.of(s.flightHoursAtLastMaintenance),
      s.nextMaintenanceDueAt,
      s.registeredAt,
    );
  }

  // --- queries ---

  get status(): DroneStatus {
    return this._status;
  }
  get totalFlightHours(): FlightHours {
    return this._totalFlightHours;
  }
  get lastMaintenanceAt(): Date | null {
    return this._lastMaintenanceAt;
  }
  get flightHoursAtLastMaintenance(): FlightHours {
    return this._flightHoursAtLastMaintenance;
  }
  get nextMaintenanceDueAt(): Date {
    return this._nextMaintenanceDueAt;
  }

  isMaintenanceDue(now: Date, policy: MaintenancePolicy): boolean {
    // The maintenance clock counts from the last service, or registration if never serviced.
    return policy.isDue(
      now,
      this._nextMaintenanceDueAt,
      this._flightHoursAtLastMaintenance,
      this._totalFlightHours,
    );
  }

  hoursUntilMaintenance(policy: MaintenancePolicy): number {
    return policy.hoursUntilDue(this._flightHoursAtLastMaintenance, this._totalFlightHours);
  }

  /** Guard used at scheduling time: only an AVAILABLE, not-overdue drone may take a mission. */
  assertAssignable(now: Date, policy: MaintenancePolicy): void {
    if (this._status !== DroneStatus.AVAILABLE) {
      throw new RuleViolationError(
        'DRONE_NOT_AVAILABLE',
        `Drone ${this.serialNumber.value} is ${this._status}; only AVAILABLE drones can be assigned.`,
      );
    }
    if (this.isMaintenanceDue(now, policy)) {
      throw new RuleViolationError(
        'DRONE_MAINTENANCE_DUE',
        `Drone ${this.serialNumber.value} has maintenance due and cannot take new missions.`,
      );
    }
  }

  // --- transitions ---

  /** Mission moved to IN_PROGRESS → drone is now flying. */
  startMission(): void {
    if (this._status !== DroneStatus.AVAILABLE) {
      throw new ConflictError(
        'DRONE_NOT_AVAILABLE',
        `Drone ${this.serialNumber.value} is ${this._status} and cannot start a mission.`,
      );
    }
    this._status = DroneStatus.IN_MISSION;
  }

  /** Mission completed → log flight hours and free the drone. Maintenance-due is derived. */
  completeMission(hoursFlown: FlightHours): void {
    if (this._status !== DroneStatus.IN_MISSION) {
      throw new ConflictError(
        'DRONE_NOT_IN_MISSION',
        `Drone ${this.serialNumber.value} is ${this._status}; cannot complete a mission.`,
      );
    }
    this._totalFlightHours = this._totalFlightHours.add(hoursFlown);
    this._status = DroneStatus.AVAILABLE;
  }

  /** Mission aborted → if the drone was flying, bring it back to AVAILABLE. */
  releaseFromMission(): void {
    if (this._status === DroneStatus.IN_MISSION) {
      this._status = DroneStatus.AVAILABLE;
    }
  }

  /**
   * Record a completed maintenance service: resets the maintenance clocks and
   * frees the drone. `hoursAtService` must be consistent with the actual total.
   */
  recordMaintenance(hoursAtService: FlightHours, performedAt: Date, policy: MaintenancePolicy): void {
    if (this._status === DroneStatus.RETIRED) {
      throw new ConflictError(
        'DRONE_RETIRED',
        `Drone ${this.serialNumber.value} is retired and cannot be serviced.`,
      );
    }
    if (this._status === DroneStatus.IN_MISSION) {
      throw new ConflictError(
        'DRONE_IN_MISSION',
        `Drone ${this.serialNumber.value} is in a mission and cannot be serviced.`,
      );
    }
    const drift = Math.abs(hoursAtService.minus(this._totalFlightHours));
    if (drift > MAINTENANCE_HOURS_TOLERANCE) {
      throw new RuleViolationError(
        'MAINTENANCE_HOURS_INCONSISTENT',
        `Reported ${hoursAtService.value}h differs from actual ${this._totalFlightHours.value}h by more than ${MAINTENANCE_HOURS_TOLERANCE}h.`,
      );
    }
    this._lastMaintenanceAt = performedAt;
    this._flightHoursAtLastMaintenance = hoursAtService;
    this._nextMaintenanceDueAt = policy.nextDueDate(performedAt);
    this._status = DroneStatus.AVAILABLE;
  }

  /** Retire the drone. Blocked if it is flying or has upcoming scheduled missions. */
  retire(hasUpcomingMissions: boolean): void {
    if (this._status === DroneStatus.RETIRED) {
      return;
    }
    if (this._status === DroneStatus.IN_MISSION) {
      throw new ConflictError(
        'DRONE_IN_MISSION',
        `Drone ${this.serialNumber.value} is in a mission and cannot be retired.`,
      );
    }
    if (hasUpcomingMissions) {
      throw new ConflictError(
        'DRONE_HAS_UPCOMING_MISSIONS',
        `Drone ${this.serialNumber.value} has upcoming missions and cannot be retired.`,
      );
    }
    this._status = DroneStatus.RETIRED;
  }

  toSnapshot(): DroneSnapshot {
    return {
      id: this.id,
      serialNumber: this.serialNumber.value,
      model: this.model,
      status: this._status,
      totalFlightHours: this._totalFlightHours.value,
      lastMaintenanceAt: this._lastMaintenanceAt,
      flightHoursAtLastMaintenance: this._flightHoursAtLastMaintenance.value,
      nextMaintenanceDueAt: this._nextMaintenanceDueAt,
      registeredAt: this.registeredAt,
    };
  }
}
