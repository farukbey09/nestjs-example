import { Column, Entity, Index, PrimaryColumn } from 'typeorm';
import { numericTransformer } from '../../../common/persistence/numeric.transformer';
import { MaintenanceType } from '../domain/maintenance.enums';

/** TypeORM persistence schema for maintenance logs. */
@Entity('maintenance_logs')
@Index('idx_maintenance_drone_performed_at', ['droneId', 'performedAt'])
export class MaintenanceLogEntity {
  @PrimaryColumn('uuid')
  id: string;

  @Column({ name: 'drone_id', type: 'uuid' })
  droneId: string;

  @Column({ name: 'type', type: 'varchar', length: 24 })
  type: MaintenanceType;

  @Column({ name: 'technician_name', type: 'varchar', length: 120 })
  technicianName: string;

  @Column({ name: 'notes', type: 'text', nullable: true })
  notes: string | null;

  @Column({ name: 'performed_at', type: 'timestamptz' })
  performedAt: Date;

  @Column({
    name: 'flight_hours_at_maintenance',
    type: 'numeric',
    precision: 8,
    scale: 2,
    transformer: numericTransformer,
  })
  flightHoursAtMaintenance: number;
}
