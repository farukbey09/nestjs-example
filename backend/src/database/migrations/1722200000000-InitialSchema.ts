import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Initial schema. Hand-written (not synchronize) so every constraint is explicit
 * and reviewable. The headline is `missions_no_overlap`: a Postgres EXCLUDE
 * constraint that makes overlapping missions per drone *impossible* at the
 * storage layer — the real guarantee behind the "no overlapping missions" rule,
 * race-condition-proof in a way a service-level `if` can never be.
 */
export class InitialSchema1722200000000 implements MigrationInterface {
  name = 'InitialSchema1722200000000';

  async up(q: QueryRunner): Promise<void> {
    // Needed for an EXCLUDE constraint that mixes equality (=) with range (&&).
    await q.query(`CREATE EXTENSION IF NOT EXISTS btree_gist;`);

    await q.query(`
      CREATE TABLE "drones" (
        "id" uuid PRIMARY KEY,
        "serial_number" varchar(13) NOT NULL,
        "model" varchar(32) NOT NULL,
        "status" varchar(16) NOT NULL,
        "total_flight_hours" numeric(8,2) NOT NULL DEFAULT 0,
        "last_maintenance_at" timestamptz,
        "flight_hours_at_last_maintenance" numeric(8,2) NOT NULL DEFAULT 0,
        "next_maintenance_due_at" timestamptz NOT NULL,
        "registered_at" timestamptz NOT NULL,
        CONSTRAINT "uq_drones_serial_number" UNIQUE ("serial_number"),
        CONSTRAINT "chk_drones_model" CHECK ("model" IN ('PHANTOM_4','MATRICE_300','MAVIC_3_ENTERPRISE')),
        CONSTRAINT "chk_drones_status" CHECK ("status" IN ('AVAILABLE','IN_MISSION','MAINTENANCE','RETIRED')),
        CONSTRAINT "chk_drones_hours_nonneg" CHECK ("total_flight_hours" >= 0 AND "flight_hours_at_last_maintenance" >= 0)
      );
    `);

    // Partial index: maintenance alerts only ever scan non-retired drones.
    await q.query(`
      CREATE INDEX "idx_drones_next_maintenance_due"
        ON "drones" ("next_maintenance_due_at")
        WHERE "status" <> 'RETIRED';
    `);

    await q.query(`
      CREATE TABLE "missions" (
        "id" uuid PRIMARY KEY,
        "name" varchar(160) NOT NULL,
        "type" varchar(32) NOT NULL,
        "drone_id" uuid NOT NULL,
        "pilot_name" varchar(120) NOT NULL,
        "site_location" varchar(200) NOT NULL,
        "planned_start" timestamptz NOT NULL,
        "planned_end" timestamptz NOT NULL,
        "status" varchar(20) NOT NULL,
        "actual_start" timestamptz,
        "actual_end" timestamptz,
        "flight_hours_logged" numeric(8,2),
        "abort_reason" text,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "fk_missions_drone" FOREIGN KEY ("drone_id") REFERENCES "drones" ("id"),
        CONSTRAINT "chk_missions_type" CHECK ("type" IN ('WIND_TURBINE_INSPECTION','SOLAR_PANEL_SURVEY','POWER_LINE_PATROL')),
        CONSTRAINT "chk_missions_status" CHECK ("status" IN ('PLANNED','PRE_FLIGHT_CHECK','IN_PROGRESS','COMPLETED','ABORTED')),
        CONSTRAINT "chk_missions_time_order" CHECK ("planned_end" > "planned_start")
      );
    `);

    // The guarantee: no two active missions for the same drone may overlap in time.
    await q.query(`
      ALTER TABLE "missions" ADD CONSTRAINT "missions_no_overlap"
        EXCLUDE USING gist (
          "drone_id" WITH =,
          tstzrange("planned_start", "planned_end", '[)') WITH &&
        )
        WHERE ("status" IN ('PLANNED','PRE_FLIGHT_CHECK','IN_PROGRESS'));
    `);

    await q.query(`
      CREATE INDEX "idx_missions_drone_planned_start"
        ON "missions" ("drone_id", "planned_start" DESC);
    `);
    await q.query(`
      CREATE INDEX "idx_missions_status_planned_start"
        ON "missions" ("status", "planned_start");
    `);

    await q.query(`
      CREATE TABLE "maintenance_logs" (
        "id" uuid PRIMARY KEY,
        "drone_id" uuid NOT NULL,
        "type" varchar(24) NOT NULL,
        "technician_name" varchar(120) NOT NULL,
        "notes" text,
        "performed_at" timestamptz NOT NULL,
        "flight_hours_at_maintenance" numeric(8,2) NOT NULL,
        CONSTRAINT "fk_maintenance_drone" FOREIGN KEY ("drone_id") REFERENCES "drones" ("id"),
        CONSTRAINT "chk_maintenance_type" CHECK ("type" IN ('ROUTINE_CHECK','BATTERY_REPLACEMENT','MOTOR_REPAIR','FIRMWARE_UPDATE','FULL_OVERHAUL'))
      );
    `);
    await q.query(`
      CREATE INDEX "idx_maintenance_drone_performed_at"
        ON "maintenance_logs" ("drone_id", "performed_at" DESC);
    `);
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`DROP TABLE IF EXISTS "maintenance_logs";`);
    await q.query(`DROP TABLE IF EXISTS "missions";`);
    await q.query(`DROP TABLE IF EXISTS "drones";`);
  }
}
