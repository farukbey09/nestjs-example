import { EntityManager, Repository } from 'typeorm';
import { Drone } from '../domain/drone';
import { DroneListFilter, DroneRepository, Page } from '../domain/drone.repository';
import { DroneEntity } from './drone.entity';
import { DroneMapper } from './drone.mapper';

/**
 * ADAPTER implementing the DroneRepository port with TypeORM. Built from an
 * EntityManager so the same class serves both the default connection and a
 * transaction (the Unit of Work passes its transactional manager in).
 */
export class TypeOrmDroneRepository extends DroneRepository {
  private readonly repo: Repository<DroneEntity>;

  constructor(manager: EntityManager) {
    super();
    this.repo = manager.getRepository(DroneEntity);
  }

  async save(drone: Drone): Promise<void> {
    await this.repo.save(DroneMapper.toEntity(drone));
  }

  async findById(id: string): Promise<Drone | null> {
    const entity = await this.repo.findOne({ where: { id } });
    return entity ? DroneMapper.toDomain(entity) : null;
  }

  async findByIdForUpdate(id: string): Promise<Drone | null> {
    const entity = await this.repo.findOne({ where: { id }, lock: { mode: 'pessimistic_write' } });
    return entity ? DroneMapper.toDomain(entity) : null;
  }

  async findBySerial(serial: string): Promise<Drone | null> {
    const entity = await this.repo.findOne({ where: { serialNumber: serial } });
    return entity ? DroneMapper.toDomain(entity) : null;
  }

  async existsBySerial(serial: string): Promise<boolean> {
    return this.repo.existsBy({ serialNumber: serial });
  }

  async list(filter: DroneListFilter, page: Page): Promise<{ items: Drone[]; total: number }> {
    const [entities, total] = await this.repo.findAndCount({
      where: filter.status ? { status: filter.status } : {},
      order: { registeredAt: 'DESC' },
      skip: page.offset,
      take: page.limit,
    });
    return { items: entities.map(DroneMapper.toDomain), total };
  }
}
