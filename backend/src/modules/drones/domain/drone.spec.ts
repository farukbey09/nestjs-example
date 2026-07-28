import { Drone } from './drone';
import { DroneModel, DroneStatus } from './drone.enums';
import { FlightHours } from './flight-hours';
import { SerialNumber } from './serial-number';
import { StandardMaintenancePolicy } from './maintenance-policy';
import { ConflictError, RuleViolationError } from '../../../common/errors/domain-error';

const policy = new StandardMaintenancePolicy();
const REGISTERED_AT = new Date('2026-01-01T00:00:00.000Z');

function newDrone(): Drone {
  return Drone.register(
    { serialNumber: SerialNumber.create('SKY-1234-5678'), model: DroneModel.PHANTOM_4, registeredAt: REGISTERED_AT },
    policy,
  );
}

describe('Drone', () => {
  it('registers AVAILABLE with zero hours and a 90-day maintenance horizon', () => {
    const drone = newDrone();
    expect(drone.status).toBe(DroneStatus.AVAILABLE);
    expect(drone.totalFlightHours.value).toBe(0);
    expect(drone.nextMaintenanceDueAt.toISOString()).toBe('2026-04-01T00:00:00.000Z');
  });

  describe('mission lifecycle effects', () => {
    it('goes IN_MISSION on start and logs hours on completion', () => {
      const drone = newDrone();
      drone.startMission();
      expect(drone.status).toBe(DroneStatus.IN_MISSION);

      drone.completeMission(FlightHours.of(3.5));
      expect(drone.status).toBe(DroneStatus.AVAILABLE);
      expect(drone.totalFlightHours.value).toBe(3.5);
    });

    it('cannot start unless AVAILABLE', () => {
      const drone = newDrone();
      drone.startMission();
      expect(() => drone.startMission()).toThrow(ConflictError);
    });

    it('cannot complete unless IN_MISSION', () => {
      expect(() => newDrone().completeMission(FlightHours.of(1))).toThrow(ConflictError);
    });

    it('releases back to AVAILABLE only when in mission', () => {
      const drone = newDrone();
      drone.releaseFromMission();
      expect(drone.status).toBe(DroneStatus.AVAILABLE);
      drone.startMission();
      drone.releaseFromMission();
      expect(drone.status).toBe(DroneStatus.AVAILABLE);
    });
  });

  describe('maintenance due', () => {
    it('is due once total hours cross the 50h threshold', () => {
      const drone = newDrone();
      drone.startMission();
      drone.completeMission(FlightHours.of(51));
      expect(drone.isMaintenanceDue(new Date('2026-01-10T00:00:00.000Z'), policy)).toBe(true);
    });

    it('is due once 90 days elapse', () => {
      const drone = newDrone();
      expect(drone.isMaintenanceDue(new Date('2026-05-01T00:00:00.000Z'), policy)).toBe(true);
    });

    it('blocks assignment when maintenance is due', () => {
      const drone = newDrone();
      expect(() => drone.assertAssignable(new Date('2026-05-01T00:00:00.000Z'), policy)).toThrow(
        RuleViolationError,
      );
    });

    it('resets the clocks after a maintenance service', () => {
      const drone = newDrone();
      drone.startMission();
      drone.completeMission(FlightHours.of(51));
      const performedAt = new Date('2026-01-15T00:00:00.000Z');
      drone.recordMaintenance(FlightHours.of(51), performedAt, policy);

      expect(drone.status).toBe(DroneStatus.AVAILABLE);
      expect(drone.isMaintenanceDue(performedAt, policy)).toBe(false);
      expect(drone.nextMaintenanceDueAt.toISOString()).toBe('2026-04-15T00:00:00.000Z');
    });

    it('rejects maintenance hours inconsistent with the actual total', () => {
      const drone = newDrone();
      drone.startMission();
      drone.completeMission(FlightHours.of(40));
      expect(() =>
        drone.recordMaintenance(FlightHours.of(80), new Date('2026-02-01T00:00:00.000Z'), policy),
      ).toThrow(RuleViolationError);
    });
  });

  describe('retirement', () => {
    it('retires an idle drone with no upcoming missions', () => {
      const drone = newDrone();
      drone.retire(false);
      expect(drone.status).toBe(DroneStatus.RETIRED);
    });

    it('cannot retire with upcoming missions', () => {
      expect(() => newDrone().retire(true)).toThrow(ConflictError);
    });

    it('cannot retire while in a mission', () => {
      const drone = newDrone();
      drone.startMission();
      expect(() => drone.retire(false)).toThrow(ConflictError);
    });
  });

  it('round-trips through a snapshot', () => {
    const drone = newDrone();
    drone.startMission();
    drone.completeMission(FlightHours.of(12.25));
    const restored = Drone.restore(drone.toSnapshot());
    expect(restored.toSnapshot()).toEqual(drone.toSnapshot());
  });
});
