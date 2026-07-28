import { TimeWindow } from './time-window';
import { ValidationError } from '../../../common/errors/domain-error';

const at = (iso: string) => new Date(iso);
const w = (s: string, e: string) => TimeWindow.create(at(s), at(e));

describe('TimeWindow', () => {
  it('rejects end <= start', () => {
    expect(() => w('2026-08-01T10:00:00Z', '2026-08-01T10:00:00Z')).toThrow(ValidationError);
    expect(() => w('2026-08-01T11:00:00Z', '2026-08-01T10:00:00Z')).toThrow(ValidationError);
  });

  it('detects overlapping windows', () => {
    const a = w('2026-08-01T10:00:00Z', '2026-08-01T12:00:00Z');
    expect(a.overlaps(w('2026-08-01T11:00:00Z', '2026-08-01T13:00:00Z'))).toBe(true);
    expect(a.overlaps(w('2026-08-01T09:00:00Z', '2026-08-01T11:00:00Z'))).toBe(true);
    expect(a.overlaps(w('2026-08-01T10:30:00Z', '2026-08-01T11:30:00Z'))).toBe(true);
  });

  it('treats touching (back-to-back) windows as non-overlapping', () => {
    const a = w('2026-08-01T10:00:00Z', '2026-08-01T12:00:00Z');
    expect(a.overlaps(w('2026-08-01T12:00:00Z', '2026-08-01T13:00:00Z'))).toBe(false);
    expect(a.overlaps(w('2026-08-01T08:00:00Z', '2026-08-01T10:00:00Z'))).toBe(false);
  });
});
