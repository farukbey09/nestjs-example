import { Mission } from './mission';
import { MissionStatus, MissionType } from './mission.enums';
import { TimeWindow } from './time-window';
import { FlightHours } from '../../drones/domain/flight-hours';
import { ConflictError, ValidationError } from '../../../common/errors/domain-error';

const NOW = new Date('2026-08-01T09:00:00.000Z');
const futureWindow = () =>
  TimeWindow.create(new Date('2026-08-02T10:00:00.000Z'), new Date('2026-08-02T12:00:00.000Z'));

function scheduled(): Mission {
  return Mission.schedule(
    {
      name: 'Turbine A inspection',
      type: MissionType.WIND_TURBINE_INSPECTION,
      droneId: 'drone-1',
      pilotName: 'Ada',
      siteLocation: 'North Sea Farm 3',
      window: futureWindow(),
    },
    NOW,
  );
}

describe('Mission', () => {
  it('schedules in PLANNED for a future window', () => {
    expect(scheduled().status).toBe(MissionStatus.PLANNED);
  });

  it('rejects a mission scheduled in the past', () => {
    const pastWindow = TimeWindow.create(
      new Date('2026-07-01T10:00:00.000Z'),
      new Date('2026-07-01T12:00:00.000Z'),
    );
    expect(() =>
      Mission.schedule(
        {
          name: 'x',
          type: MissionType.SOLAR_PANEL_SURVEY,
          droneId: 'd',
          pilotName: 'p',
          siteLocation: 's',
          window: pastWindow,
        },
        NOW,
      ),
    ).toThrow(ValidationError);
  });

  it('runs the happy path PLANNED → PRE_FLIGHT → IN_PROGRESS → COMPLETED', () => {
    const m = scheduled();
    m.beginPreFlightCheck();
    expect(m.status).toBe(MissionStatus.PRE_FLIGHT_CHECK);
    m.start(new Date('2026-08-02T10:00:00.000Z'));
    expect(m.status).toBe(MissionStatus.IN_PROGRESS);
    expect(m.actualStart).not.toBeNull();
    m.complete(FlightHours.of(1.75), new Date('2026-08-02T11:45:00.000Z'));
    expect(m.status).toBe(MissionStatus.COMPLETED);
    expect(m.flightHoursLogged?.value).toBe(1.75);
  });

  it('blocks an illegal transition', () => {
    const m = scheduled();
    expect(() => m.start(NOW)).toThrow(ConflictError); // PLANNED -> IN_PROGRESS skips PRE_FLIGHT
  });

  it('requires a reason to abort', () => {
    const m = scheduled();
    expect(() => m.abort('  ', NOW)).toThrow(ValidationError);
    m.abort('Weather', NOW);
    expect(m.status).toBe(MissionStatus.ABORTED);
    expect(m.abortReason).toBe('Weather');
  });
});
