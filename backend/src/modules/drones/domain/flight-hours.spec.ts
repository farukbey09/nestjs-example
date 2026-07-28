import { FlightHours } from './flight-hours';
import { ValidationError } from '../../../common/errors/domain-error';

describe('FlightHours', () => {
  it('creates from a valid number and rounds to 2 decimals', () => {
    expect(FlightHours.of(12.345).value).toBe(12.35);
    expect(FlightHours.of(0).value).toBe(0);
  });

  it.each([-1, NaN, Infinity])('rejects invalid value %s', (value) => {
    expect(() => FlightHours.of(value)).toThrow(ValidationError);
  });

  it('adds without float drift', () => {
    let hours = FlightHours.ZERO;
    for (let i = 0; i < 10; i++) {
      hours = hours.add(FlightHours.of(0.1));
    }
    expect(hours.value).toBe(1);
  });

  it('computes signed difference', () => {
    expect(FlightHours.of(70).minus(FlightHours.of(20))).toBe(50);
    expect(FlightHours.of(20).minus(FlightHours.of(70))).toBe(-50);
  });
});
