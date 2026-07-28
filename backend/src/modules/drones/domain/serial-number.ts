import { ValidationError } from '../../../common/errors/domain-error';

/**
 * Value Object for a drone serial number: `SKY-XXXX-XXXX` where X is
 * alphanumeric. Immutable, self-validating, equality by value. Constructing an
 * invalid one is impossible — no code downstream needs to re-check the format.
 */
export class SerialNumber {
  private static readonly PATTERN = /^SKY-[A-Z0-9]{4}-[A-Z0-9]{4}$/;

  private constructor(public readonly value: string) {}

  static create(raw: string): SerialNumber {
    if (typeof raw !== 'string') {
      throw new ValidationError('INVALID_SERIAL_NUMBER', 'Serial number must be a string.');
    }
    const normalized = raw.trim().toUpperCase();
    if (!SerialNumber.PATTERN.test(normalized)) {
      throw new ValidationError(
        'INVALID_SERIAL_NUMBER',
        `Serial number "${raw}" must match SKY-XXXX-XXXX (X alphanumeric).`,
      );
    }
    return new SerialNumber(normalized);
  }

  equals(other: SerialNumber): boolean {
    return this.value === other.value;
  }

  toString(): string {
    return this.value;
  }
}
