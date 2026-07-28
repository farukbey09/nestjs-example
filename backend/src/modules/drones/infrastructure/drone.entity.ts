import { Column, Entity, PrimaryColumn } from 'typeorm';
import { numericTransformer } from '../../../common/persistence/numeric.transformer';
import { DroneModel, DroneStatus } from '../domain/drone.enums';

/**
 * TypeORM persistence schema — NOT the domain model. It is a dumb data holder;
 * all behavior lives on the `Drone` domain class. The mapper converts between
 * the two. Column names are snake_case to match the migration-defined schema.
 */
@Entity('drones')
export class DroneEntity {
  @PrimaryColumn('uuid')
  id: string;

  @Column({ name: 'serial_number', type: 'varchar', length: 13, unique: true })
  serialNumber: string;

  @Column({ name: 'model', type: 'varchar', length: 32 })
  model: DroneModel;

  @Column({ name: 'status', type: 'varchar', length: 16 })
  status: DroneStatus;

  @Column({
    name: 'total_flight_hours',
    type: 'numeric',
    precision: 8,
    scale: 2,
    default: 0,
    transformer: numericTransformer,
  })
  totalFlightHours: number;

  @Column({ name: 'last_maintenance_at', type: 'timestamptz', nullable: true })
  lastMaintenanceAt: Date | null;

  @Column({
    name: 'flight_hours_at_last_maintenance',
    type: 'numeric',
    precision: 8,
    scale: 2,
    default: 0,
    transformer: numericTransformer,
  })
  flightHoursAtLastMaintenance: number;

  @Column({ name: 'next_maintenance_due_at', type: 'timestamptz' })
  nextMaintenanceDueAt: Date;

  @Column({ name: 'registered_at', type: 'timestamptz' })
  registeredAt: Date;
}
