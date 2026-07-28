import { StandardMaintenancePolicy } from './maintenance-policy';
import { FlightHours } from './flight-hours';

describe('StandardMaintenancePolicy', () => {
  const policy = new StandardMaintenancePolicy();
  const base = new Date('2026-01-01T00:00:00.000Z');

  it('computes the next due date 90 days out', () => {
    const due = policy.nextDueDate(base);
    expect(due.toISOString()).toBe('2026-04-01T00:00:00.000Z');
  });

  it('computes hours until the 50h threshold', () => {
    expect(policy.hoursUntilDue(FlightHours.of(100), FlightHours.of(130))).toBe(20);
    expect(policy.hoursUntilDue(FlightHours.of(100), FlightHours.of(160))).toBe(-10);
  });

  describe('isDue', () => {
    const due = policy.nextDueDate(base); // 2026-04-01

    it('is not due before date and under hour budget', () => {
      const now = new Date('2026-02-01T00:00:00.000Z');
      expect(policy.isDue(now, due, FlightHours.of(100), FlightHours.of(120))).toBe(false);
    });

    it('is due when the calendar date has passed (time path)', () => {
      const now = new Date('2026-04-02T00:00:00.000Z');
      expect(policy.isDue(now, due, FlightHours.of(100), FlightHours.of(120))).toBe(true);
    });

    it('is due when the hour budget is exhausted (hours path)', () => {
      const now = new Date('2026-02-01T00:00:00.000Z');
      expect(policy.isDue(now, due, FlightHours.of(100), FlightHours.of(151))).toBe(true);
    });

    it('is due exactly at the hour boundary', () => {
      const now = new Date('2026-02-01T00:00:00.000Z');
      expect(policy.isDue(now, due, FlightHours.of(100), FlightHours.of(150))).toBe(true);
    });
  });
});
