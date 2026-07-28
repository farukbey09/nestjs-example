import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { MissionUnitOfWork, MissionTxRepositories } from '../domain/mission-unit-of-work';
import { TypeOrmDroneRepository } from '../../drones/infrastructure/typeorm-drone.repository';
import { TypeOrmMissionRepository } from './typeorm-mission.repository';

/** ADAPTER: runs `work` inside one TypeORM transaction with repos bound to it. */
@Injectable()
export class TypeOrmMissionUnitOfWork extends MissionUnitOfWork {
  constructor(private readonly dataSource: DataSource) {
    super();
  }

  execute<T>(work: (repos: MissionTxRepositories) => Promise<T>): Promise<T> {
    return this.dataSource.transaction((manager) =>
      work({
        drones: new TypeOrmDroneRepository(manager),
        missions: new TypeOrmMissionRepository(manager),
      }),
    );
  }
}
