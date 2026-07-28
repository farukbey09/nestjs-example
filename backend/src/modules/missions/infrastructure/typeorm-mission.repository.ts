import { EntityManager, Repository } from 'typeorm';
import { Mission } from '../domain/mission';
import { MissionListFilter, MissionRepository } from '../domain/mission.repository';
import { MissionStatus } from '../domain/mission.enums';
import { TimeWindow } from '../domain/time-window';
import { Page } from '../../drones/domain/drone.repository';
import { MissionEntity } from './mission.entity';
import { MissionMapper } from './mission.mapper';

const ACTIVE_STATUSES = [
  MissionStatus.PLANNED,
  MissionStatus.PRE_FLIGHT_CHECK,
  MissionStatus.IN_PROGRESS,
];

/** ADAPTER: MissionRepository over TypeORM, with explicit queries for the ranges/overlaps. */
export class TypeOrmMissionRepository extends MissionRepository {
  private readonly repo: Repository<MissionEntity>;

  constructor(manager: EntityManager) {
    super();
    this.repo = manager.getRepository(MissionEntity);
  }

  async save(mission: Mission): Promise<void> {
    await this.repo.save(MissionMapper.toEntity(mission));
  }

  async findById(id: string): Promise<Mission | null> {
    const entity = await this.repo.findOne({ where: { id } });
    return entity ? MissionMapper.toDomain(entity) : null;
  }

  async findByIdForUpdate(id: string): Promise<Mission | null> {
    const entity = await this.repo.findOne({ where: { id }, lock: { mode: 'pessimistic_write' } });
    return entity ? MissionMapper.toDomain(entity) : null;
  }

  async list(
    filter: MissionListFilter,
    page: Page,
  ): Promise<{ items: Mission[]; total: number }> {
    const qb = this.repo.createQueryBuilder('m');
    if (filter.status) qb.andWhere('m.status = :status', { status: filter.status });
    if (filter.droneId) qb.andWhere('m.drone_id = :droneId', { droneId: filter.droneId });
    if (filter.type) qb.andWhere('m.type = :type', { type: filter.type });
    if (filter.from) qb.andWhere('m.planned_start >= :from', { from: filter.from });
    if (filter.to) qb.andWhere('m.planned_start < :to', { to: filter.to });

    const [entities, total] = await qb
      .orderBy('m.planned_start', 'DESC')
      .skip(page.offset)
      .take(page.limit)
      .getManyAndCount();

    return { items: entities.map(MissionMapper.toDomain), total };
  }

  async findByDroneId(droneId: string, limit: number): Promise<Mission[]> {
    const entities = await this.repo.find({
      where: { droneId },
      order: { plannedStart: 'DESC' },
      take: limit,
    });
    return entities.map(MissionMapper.toDomain);
  }

  async hasBlockingMissionsForDrone(droneId: string): Promise<boolean> {
    return this.repo
      .createQueryBuilder('m')
      .where('m.drone_id = :droneId', { droneId })
      .andWhere('m.status IN (:...statuses)', { statuses: ACTIVE_STATUSES })
      .getExists();
  }

  async overlapsExisting(
    droneId: string,
    window: TimeWindow,
    excludeMissionId?: string,
  ): Promise<boolean> {
    const qb = this.repo
      .createQueryBuilder('m')
      .where('m.drone_id = :droneId', { droneId })
      .andWhere('m.status IN (:...statuses)', { statuses: ACTIVE_STATUSES })
      // Same half-open range overlap the DB EXCLUDE constraint enforces.
      .andWhere(
        `tstzrange(m.planned_start, m.planned_end, '[)') && tstzrange(:start, :end, '[)')`,
        { start: window.start, end: window.end },
      );
    if (excludeMissionId) qb.andWhere('m.id <> :excludeMissionId', { excludeMissionId });
    return qb.getExists();
  }

  async countStartingBetween(from: Date, to: Date): Promise<number> {
    return this.repo
      .createQueryBuilder('m')
      .where('m.planned_start >= :from', { from })
      .andWhere('m.planned_start < :to', { to })
      .andWhere('m.status IN (:...statuses)', { statuses: ACTIVE_STATUSES })
      .getCount();
  }

  async findUpcoming(now: Date, limit: number): Promise<Mission[]> {
    const entities = await this.repo
      .createQueryBuilder('m')
      .where('m.planned_start >= :now', { now })
      .andWhere('m.status IN (:...statuses)', { statuses: ACTIVE_STATUSES })
      .orderBy('m.planned_start', 'ASC')
      .take(limit)
      .getMany();
    return entities.map(MissionMapper.toDomain);
  }

  async findRecent(limit: number): Promise<Mission[]> {
    const entities = await this.repo.find({
      order: { createdAt: 'DESC' },
      take: limit,
    });
    return entities.map(MissionMapper.toDomain);
  }
}
