import { FleetHealthService } from './fleet-health.service';
import { FleetHealthReadRepository } from './domain/fleet-health.read-repository';
import { MissionRepository } from '../missions/domain/mission.repository';
import { DroneStatus } from '../drones/domain/drone.enums';
import { StandardMaintenancePolicy } from '../drones/domain/maintenance-policy';
import { FixedClock } from '../../common/clock/fixed-clock';

describe('FleetHealthService', () => {
  const now = new Date('2026-07-28T00:00:00.000Z');

  function build(overrides?: {
    countStartingBetween?: jest.Mock;
  }): { service: FleetHealthService; countMock: jest.Mock } {
    const read: FleetHealthReadRepository = {
      statusSummary: jest.fn().mockResolvedValue({
        total: 20,
        byStatus: {
          [DroneStatus.AVAILABLE]: 12,
          [DroneStatus.IN_MISSION]: 3,
          [DroneStatus.MAINTENANCE]: 4,
          [DroneStatus.RETIRED]: 1,
        },
        averageFlightHours: 137.5,
      }),
      overdueDrones: jest.fn().mockResolvedValue([
        {
          id: 'd1',
          serialNumber: 'SKY-0001-0001',
          model: 'PHANTOM_4',
          status: DroneStatus.AVAILABLE,
          totalFlightHours: 60,
          nextMaintenanceDueAt: new Date('2026-07-01T00:00:00.000Z'),
        },
      ]),
    } as unknown as FleetHealthReadRepository;

    const countMock = overrides?.countStartingBetween ?? jest.fn().mockResolvedValue(5);
    const missions = { countStartingBetween: countMock } as unknown as MissionRepository;

    const service = new FleetHealthService(
      read,
      missions,
      new FixedClock(now),
      new StandardMaintenancePolicy(),
    );
    return { service, countMock };
  }

  it('assembles the report from read queries', async () => {
    const { service } = build();
    const report = await service.report();

    expect(report.total).toBe(20);
    expect(report.byStatus[DroneStatus.MAINTENANCE]).toBe(4);
    expect(report.averageFlightHours).toBe(137.5);
    expect(report.missionsNext24h).toBe(5);
    expect(report.overdueMaintenance).toHaveLength(1);
    expect(report.overdueMaintenance[0].serialNumber).toBe('SKY-0001-0001');
    expect(report.overdueMaintenance[0].nextMaintenanceDueAt).toBe('2026-07-01T00:00:00.000Z');
  });

  it('counts missions strictly within the next 24 hours', async () => {
    const { service, countMock } = build();
    await service.report();

    const [from, to] = countMock.mock.calls[0];
    expect(from).toEqual(now);
    expect((to as Date).toISOString()).toBe('2026-07-29T00:00:00.000Z');
  });
});
