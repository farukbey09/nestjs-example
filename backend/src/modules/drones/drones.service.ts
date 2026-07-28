import { Injectable } from '@nestjs/common';
import { Clock } from '../../common/clock/clock';
import { ConflictError, NotFoundError } from '../../common/errors/domain-error';
import { MaintenanceLog } from '../maintenance/domain/maintenance-log';
import { MaintenanceLogRepository } from '../maintenance/domain/maintenance-log.repository';
import { Mission } from '../missions/domain/mission';
import { MissionRepository } from '../missions/domain/mission.repository';
import { CreateDroneDto } from './dto/create-drone.dto';
import { DroneQueryDto } from './dto/drone-query.dto';
import { Drone } from './domain/drone';
import { DroneRepository } from './domain/drone.repository';
import { MaintenancePolicy } from './domain/maintenance-policy';
import { SerialNumber } from './domain/serial-number';

const HISTORY_LIMIT = 50;

/**
 * Orchestration only — the fleet rules live on the Drone aggregate. This service
 * coordinates persistence and cross-aggregate reads (retire guard, detail page).
 */
@Injectable()
export class DronesService {
  constructor(
    private readonly drones: DroneRepository,
    private readonly missions: MissionRepository,
    private readonly maintenanceLogs: MaintenanceLogRepository,
    private readonly clock: Clock,
    private readonly policy: MaintenancePolicy,
  ) {}

  async register(dto: CreateDroneDto): Promise<Drone> {
    const serial = SerialNumber.create(dto.serialNumber);
    if (await this.drones.existsBySerial(serial.value)) {
      throw new ConflictError(
        'DUPLICATE_SERIAL_NUMBER',
        `A drone with serial ${serial.value} already exists.`,
      );
    }
    const drone = Drone.register(
      { serialNumber: serial, model: dto.model, registeredAt: this.clock.now() },
      this.policy,
    );
    await this.drones.save(drone);
    return drone;
  }

  async getById(id: string): Promise<Drone> {
    const drone = await this.drones.findById(id);
    if (!drone) {
      throw new NotFoundError('DRONE_NOT_FOUND', `Drone ${id} not found.`);
    }
    return drone;
  }

  list(query: DroneQueryDto): Promise<{ items: Drone[]; total: number }> {
    return this.drones.list(
      { status: query.status },
      { offset: query.offset, limit: query.limit },
    );
  }

  async getDetail(
    id: string,
  ): Promise<{ drone: Drone; missions: Mission[]; maintenanceLogs: MaintenanceLog[] }> {
    const drone = await this.getById(id);
    const [missions, maintenanceLogs] = await Promise.all([
      this.missions.findByDroneId(id, HISTORY_LIMIT),
      this.maintenanceLogs.findByDroneId(id, HISTORY_LIMIT),
    ]);
    return { drone, missions, maintenanceLogs };
  }

  async retire(id: string): Promise<Drone> {
    const drone = await this.getById(id);
    const hasUpcoming = await this.missions.hasBlockingMissionsForDrone(id);
    drone.retire(hasUpcoming); // rule enforced inside the aggregate
    await this.drones.save(drone);
    return drone;
  }
}
