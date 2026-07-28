import { Column, Entity, Index, PrimaryColumn } from 'typeorm';
import { numericTransformer } from '../../../common/persistence/numeric.transformer';
import { MissionStatus, MissionType } from '../domain/mission.enums';

/** TypeORM persistence schema for missions — a data holder, not the domain model. */
@Entity('missions')
@Index('idx_missions_drone_planned_start', ['droneId', 'plannedStart'])
@Index('idx_missions_status_planned_start', ['status', 'plannedStart'])
export class MissionEntity {
  @PrimaryColumn('uuid')
  id: string;

  @Column({ name: 'name', type: 'varchar', length: 160 })
  name: string;

  @Column({ name: 'type', type: 'varchar', length: 32 })
  type: MissionType;

  @Column({ name: 'drone_id', type: 'uuid' })
  droneId: string;

  @Column({ name: 'pilot_name', type: 'varchar', length: 120 })
  pilotName: string;

  @Column({ name: 'site_location', type: 'varchar', length: 200 })
  siteLocation: string;

  @Column({ name: 'planned_start', type: 'timestamptz' })
  plannedStart: Date;

  @Column({ name: 'planned_end', type: 'timestamptz' })
  plannedEnd: Date;

  @Column({ name: 'status', type: 'varchar', length: 20 })
  status: MissionStatus;

  @Column({ name: 'actual_start', type: 'timestamptz', nullable: true })
  actualStart: Date | null;

  @Column({ name: 'actual_end', type: 'timestamptz', nullable: true })
  actualEnd: Date | null;

  @Column({
    name: 'flight_hours_logged',
    type: 'numeric',
    precision: 8,
    scale: 2,
    nullable: true,
    transformer: numericTransformer,
  })
  flightHoursLogged: number | null;

  @Column({ name: 'abort_reason', type: 'text', nullable: true })
  abortReason: string | null;

  @Column({ name: 'created_at', type: 'timestamptz', default: () => 'now()' })
  createdAt: Date;
}
