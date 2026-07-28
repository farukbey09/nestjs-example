import { ValueTransformer } from 'typeorm';

/**
 * Postgres `numeric` is returned by the driver as a *string* to preserve
 * precision. We store flight hours as numeric(8,2) (never float — the 50-hour
 * maintenance threshold must not accumulate rounding error), so every read is
 * parsed back to a number here, in one place.
 */
export const numericTransformer: ValueTransformer = {
  to: (value: number | null): number | null => value,
  from: (value: string | null): number | null => (value === null ? null : Number(value)),
};
