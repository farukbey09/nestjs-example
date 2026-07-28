import { ValidationError } from '../../../common/errors/domain-error';

/**
 * Value Object for flight hours. Non-negative, 2-decimal precision (matches the
 * numeric(8,2) column). Immutable — arithmetic returns a new instance. Kept as a
 * VO rather than a raw number to avoid primitive obsession and float drift: the
 * 50-hour maintenance threshold is a real boundary and must not accumulate error.
 */
export class FlightHours {
  static readonly ZERO = new FlightHours(0);

  private constructor(public readonly value: number) {}

  static of(raw: number): FlightHours {
    if (typeof raw !== 'number' || !Number.isFinite(raw)) {
      throw new ValidationError('INVALID_FLIGHT_HOURS', 'Flight hours must be a finite number.');
    }
    if (raw < 0) {
      throw new ValidationError('INVALID_FLIGHT_HOURS', 'Flight hours cannot be negative.');
    }
    // Round to 2 decimals to stay in lockstep with the DB column.
    return new FlightHours(Math.round(raw * 100) / 100);
  }

  add(other: FlightHours): FlightHours {
    return FlightHours.of(this.value + other.value);
  }

  minus(other: FlightHours): number {
    return Math.round((this.value - other.value) * 100) / 100;
  }

  isAtLeast(other: FlightHours): boolean {
    return this.value >= other.value;
  }

  equals(other: FlightHours): boolean {
    return this.value === other.value;
  }
}
