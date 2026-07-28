import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { DroneStatus } from '../../drones/domain/drone.enums';
import {
  FleetHealthReadRepository,
  FleetStatusSummary,
  OverdueDroneRow,
} from '../domain/fleet-health.read-repository';

/**
 * ADAPTER using explicit SQL. The summary is a *single* aggregate scan with
 * `COUNT(*) FILTER (WHERE …)` (Postgres-specific) — no per-status round trips,
 * no N+1. This is the "explicit queries over ORM magic" the brief asks for.
 */
@Injectable()
export class TypeOrmFleetHealthReadRepository extends FleetHealthReadRepository {
  constructor(private readonly dataSource: DataSource) {
    super();
  }

  async statusSummary(): Promise<FleetStatusSummary> {
    const [row] = await this.dataSource.query<
      Array<{
        total: string;
        available: string;
        in_mission: string;
        maintenance: string;
        retired: string;
        avg_flight_hours: string | null;
      }>
    >(`
      SELECT
        COUNT(*)                                        AS total,
        COUNT(*) FILTER (WHERE status = 'AVAILABLE')    AS available,
        COUNT(*) FILTER (WHERE status = 'IN_MISSION')   AS in_mission,
        COUNT(*) FILTER (WHERE status = 'MAINTENANCE')  AS maintenance,
        COUNT(*) FILTER (WHERE status = 'RETIRED')      AS retired,
        AVG(total_flight_hours)                         AS avg_flight_hours
      FROM drones;
    `);

    return {
      total: Number(row.total),
      byStatus: {
        [DroneStatus.AVAILABLE]: Number(row.available),
        [DroneStatus.IN_MISSION]: Number(row.in_mission),
        [DroneStatus.MAINTENANCE]: Number(row.maintenance),
        [DroneStatus.RETIRED]: Number(row.retired),
      },
      averageFlightHours: row.avg_flight_hours ? Number(Number(row.avg_flight_hours).toFixed(2)) : 0,
    };
  }

  async overdueDrones(now: Date, intervalHours: number): Promise<OverdueDroneRow[]> {
    // Overdue by EITHER path: calendar date passed, OR hour budget exhausted.
    const rows = await this.dataSource.query<
      Array<{
        id: string;
        serial_number: string;
        model: string;
        status: string;
        total_flight_hours: string;
        next_maintenance_due_at: Date;
      }>
    >(
      `
      SELECT id, serial_number, model, status, total_flight_hours, next_maintenance_due_at
      FROM drones
      WHERE status <> 'RETIRED'
        AND (
          next_maintenance_due_at <= $1
          OR (flight_hours_at_last_maintenance + $2) <= total_flight_hours
        )
      ORDER BY next_maintenance_due_at ASC;
    `,
      [now, intervalHours],
    );

    return rows.map((r) => ({
      id: r.id,
      serialNumber: r.serial_number,
      model: r.model as OverdueDroneRow['model'],
      status: r.status as DroneStatus,
      totalFlightHours: Number(r.total_flight_hours),
      nextMaintenanceDueAt: r.next_maintenance_due_at,
    }));
  }
}
