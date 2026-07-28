import { EntityManager, Repository } from 'typeorm';
import { Page } from '../../drones/domain/drone.repository';
import { MaintenanceLog } from '../domain/maintenance-log';
import { MaintenanceLogRepository } from '../domain/maintenance-log.repository';
import { MaintenanceLogEntity } from './maintenance-log.entity';
import { MaintenanceLogMapper } from './maintenance-log.mapper';

/** ADAPTER: MaintenanceLogRepository over TypeORM. */
export class TypeOrmMaintenanceLogRepository extends MaintenanceLogRepository {
  private readonly repo: Repository<MaintenanceLogEntity>;

  constructor(manager: EntityManager) {
    super();
    this.repo = manager.getRepository(MaintenanceLogEntity);
  }

  async save(log: MaintenanceLog): Promise<void> {
    await this.repo.save(MaintenanceLogMapper.toEntity(log));
  }

  async findByDroneId(droneId: string, limit: number): Promise<MaintenanceLog[]> {
    const entities = await this.repo.find({
      where: { droneId },
      order: { performedAt: 'DESC' },
      take: limit,
    });
    return entities.map(MaintenanceLogMapper.toDomain);
  }

  async list(page: Page): Promise<{ items: MaintenanceLog[]; total: number }> {
    const [entities, total] = await this.repo.findAndCount({
      order: { performedAt: 'DESC' },
      skip: page.offset,
      take: page.limit,
    });
    return { items: entities.map(MaintenanceLogMapper.toDomain), total };
  }
}
