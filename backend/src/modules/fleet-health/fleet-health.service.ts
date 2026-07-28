import { Injectable } from '@nestjs/common';
import { Clock } from '../../common/clock/clock';
import { DroneStatus } from '../drones/domain/drone.enums';
import { MaintenancePolicy } from '../drones/domain/maintenance-policy';
import { MissionRepository } from '../missions/domain/mission.repository';
import { FleetHealthReadRepository, OverdueDroneRow } from './domain/fleet-health.read-repository';

const HOURS_24 = 24 * 60 * 60 * 1000;

export interface FleetHealthReport {
  total: number;
  byStatus: Record<DroneStatus, number>;
  averageFlightHours: number;
  missionsNext24h: number;
  overdueMaintenance: Array<{
    id: string;
    serialNumber: string;
    model: string;
    status: string;
    totalFlightHours: number;
    nextMaintenanceDueAt: string;
  }>;
}

/** Assembles the fleet-health report from read-side queries — pure aggregation, no writes. */
@Injectable()
export class FleetHealthService {
  constructor(
    private readonly read: FleetHealthReadRepository,
    private readonly missions: MissionRepository,
    private readonly clock: Clock,
    private readonly policy: MaintenancePolicy,
  ) {}

  async report(): Promise<FleetHealthReport> {
    const now = this.clock.now();
    const [summary, overdue, missionsNext24h] = await Promise.all([
      this.read.statusSummary(),
      this.read.overdueDrones(now, this.policy.intervalHours),
      this.missions.countStartingBetween(now, new Date(now.getTime() + HOURS_24)),
    ]);

    return {
      total: summary.total,
      byStatus: summary.byStatus,
      averageFlightHours: summary.averageFlightHours,
      missionsNext24h,
      overdueMaintenance: overdue.map(this.toOverdueResponse),
    };
  }

  private toOverdueResponse(row: OverdueDroneRow) {
    return {
      id: row.id,
      serialNumber: row.serialNumber,
      model: row.model,
      status: row.status,
      totalFlightHours: row.totalFlightHours,
      nextMaintenanceDueAt: row.nextMaintenanceDueAt.toISOString(),
    };
  }
}
