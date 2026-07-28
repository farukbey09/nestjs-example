import { FlightHours } from './flight-hours';

const MS_PER_DAY = 24 * 60 * 60 * 1000;

/**
 * Strategy for "when is maintenance due?". The rule (50 flight hours OR 90 days,
 * whichever comes first) is isolated behind this abstraction so a future
 * requirement — e.g. a different interval per maintenance type or drone model —
 * is a new subclass, not an edit scattered across services.
 *
 * The stored `nextMaintenanceDueAt` is date-based (last + intervalDays). The
 * hour threshold is a *separate* signal because you cannot convert an hours
 * budget into a calendar date — the two are OR'd together in `isDue`.
 */
export abstract class MaintenancePolicy {
  abstract readonly intervalDays: number;
  abstract readonly intervalHours: number;

  /** The calendar due date, counted from the last maintenance (or registration). */
  nextDueDate(from: Date): Date {
    return new Date(from.getTime() + this.intervalDays * MS_PER_DAY);
  }

  /** Hours left before the hour-based threshold trips (can go negative = overdue). */
  hoursUntilDue(hoursAtLastMaintenance: FlightHours, currentTotal: FlightHours): number {
    return this.intervalHours - currentTotal.minus(hoursAtLastMaintenance);
  }

  /** Due when either the date has passed OR the hour budget is exhausted. */
  isDue(
    now: Date,
    nextDueDate: Date,
    hoursAtLastMaintenance: FlightHours,
    currentTotal: FlightHours,
  ): boolean {
    const dateElapsed = now.getTime() >= nextDueDate.getTime();
    const hoursExhausted = this.hoursUntilDue(hoursAtLastMaintenance, currentTotal) <= 0;
    return dateElapsed || hoursExhausted;
  }
}

/** The regulatory default: 50 flight hours or 90 days. */
export class StandardMaintenancePolicy extends MaintenancePolicy {
  readonly intervalDays = 90;
  readonly intervalHours = 50;
}
