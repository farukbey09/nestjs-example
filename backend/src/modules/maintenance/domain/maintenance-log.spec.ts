import { MaintenanceLog } from './maintenance-log';
import { MaintenanceType } from './maintenance.enums';
import { FlightHours } from '../../drones/domain/flight-hours';
import { ValidationError } from '../../../common/errors/domain-error';

const PERFORMED_AT = new Date('2026-03-10T12:00:00.000Z');

function record(overrides: Partial<Parameters<typeof MaintenanceLog.record>[0]> = {}): MaintenanceLog {
  return MaintenanceLog.record({
    droneId: 'drone-1',
    type: MaintenanceType.ROUTINE_CHECK,
    technicianName: 'K. Tanaka',
    notes: 'All good',
    performedAt: PERFORMED_AT,
    flightHoursAtMaintenance: FlightHours.of(42.5),
    ...overrides,
  });
}

describe('MaintenanceLog', () => {
  it('records a service with a generated id and the given fields', () => {
    const log = record();
    const s = log.toSnapshot();
    expect(s.id).toMatch(/[0-9a-f-]{36}/);
    expect(s.droneId).toBe('drone-1');
    expect(s.type).toBe(MaintenanceType.ROUTINE_CHECK);
    expect(s.technicianName).toBe('K. Tanaka');
    expect(s.notes).toBe('All good');
    expect(s.performedAt).toBe(PERFORMED_AT);
    expect(s.flightHoursAtMaintenance).toBe(42.5);
  });

  it('trims the technician name', () => {
    expect(record({ technicianName: '  L. Novak  ' }).toSnapshot().technicianName).toBe('L. Novak');
  });

  it('requires a technician name', () => {
    expect(() => record({ technicianName: '   ' })).toThrow(ValidationError);
  });

  it('normalizes blank or missing notes to null', () => {
    expect(record({ notes: '   ' }).toSnapshot().notes).toBeNull();
    expect(record({ notes: null }).toSnapshot().notes).toBeNull();
    expect(record({ notes: undefined }).toSnapshot().notes).toBeNull();
  });

  it('trims non-empty notes', () => {
    expect(record({ notes: '  replaced battery  ' }).toSnapshot().notes).toBe('replaced battery');
  });

  it('round-trips through a snapshot', () => {
    const log = record();
    const restored = MaintenanceLog.restore(log.toSnapshot());
    expect(restored.toSnapshot()).toEqual(log.toSnapshot());
  });
});
