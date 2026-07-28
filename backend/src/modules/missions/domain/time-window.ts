import { ValidationError } from '../../../common/errors/domain-error';

/**
 * Value Object for a scheduled [start, end) interval. Immutable and
 * self-validating (end must be strictly after start). `overlaps` is the
 * in-memory mirror of the Postgres `tstzrange && tstzrange` exclusion
 * constraint — same half-open semantics, so back-to-back missions don't clash.
 */
export class TimeWindow {
  private constructor(
    public readonly start: Date,
    public readonly end: Date,
  ) {}

  static create(start: Date, end: Date): TimeWindow {
    if (!(start instanceof Date) || Number.isNaN(start.getTime())) {
      throw new ValidationError('INVALID_TIME_WINDOW', 'Start must be a valid date.');
    }
    if (!(end instanceof Date) || Number.isNaN(end.getTime())) {
      throw new ValidationError('INVALID_TIME_WINDOW', 'End must be a valid date.');
    }
    if (end.getTime() <= start.getTime()) {
      throw new ValidationError('INVALID_TIME_WINDOW', 'End must be after start.');
    }
    return new TimeWindow(start, end);
  }

  /** Half-open overlap: [aStart, aEnd) ∩ [bStart, bEnd) ≠ ∅. */
  overlaps(other: TimeWindow): boolean {
    return this.start.getTime() < other.end.getTime() && other.start.getTime() < this.end.getTime();
  }

  startsAtOrAfter(moment: Date): boolean {
    return this.start.getTime() >= moment.getTime();
  }
}
