import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Clock } from '../../common/clock/clock';
import { PaginatedResult, paginated } from '../../common/dto/pagination.dto';
import { toMaintenanceLogResponse } from '../maintenance/dto/maintenance-response.dto';
import { toMissionResponse } from '../missions/dto/mission-response.dto';
import { MaintenancePolicy } from './domain/maintenance-policy';
import { DronesService } from './drones.service';
import { CreateDroneDto } from './dto/create-drone.dto';
import { DroneQueryDto } from './dto/drone-query.dto';
import { DroneResponse, toDroneResponse } from './dto/drone-response.dto';

@ApiTags('drones')
@Controller('drones')
export class DronesController {
  constructor(
    private readonly drones: DronesService,
    private readonly clock: Clock,
    private readonly policy: MaintenancePolicy,
  ) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  async create(@Body() dto: CreateDroneDto): Promise<DroneResponse> {
    const drone = await this.drones.register(dto);
    return this.present(drone);
  }

  @Get()
  async list(@Query() query: DroneQueryDto): Promise<PaginatedResult<DroneResponse>> {
    const { items, total } = await this.drones.list(query);
    return paginated(items.map((d) => this.present(d)), total, query);
  }

  @Get(':id')
  async detail(@Param('id', ParseUUIDPipe) id: string) {
    const { drone, missions, maintenanceLogs } = await this.drones.getDetail(id);
    return {
      ...this.present(drone),
      missions: missions.map(toMissionResponse),
      maintenanceLogs: maintenanceLogs.map(toMaintenanceLogResponse),
    };
  }

  @Post(':id/retire')
  @HttpCode(HttpStatus.OK)
  async retire(@Param('id', ParseUUIDPipe) id: string): Promise<DroneResponse> {
    const drone = await this.drones.retire(id);
    return this.present(drone);
  }

  private present(drone: Parameters<typeof toDroneResponse>[0]): DroneResponse {
    return toDroneResponse(drone, this.clock.now(), this.policy);
  }
}
