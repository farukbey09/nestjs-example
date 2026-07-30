import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { MaintenanceService } from './maintenance.service';
import { RecordMaintenanceDto } from './dto/record-maintenance.dto';
import {
  MaintenanceLogResponse,
  toMaintenanceLogResponse,
} from './dto/maintenance-response.dto';

/** Maintenance logs are a nested resource under a drone. */
@ApiTags('maintenance')
@Controller('drones/:droneId/maintenance-logs')
export class MaintenanceController {
  constructor(private readonly maintenance: MaintenanceService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  async record(
    @Param('droneId', ParseUUIDPipe) droneId: string,
    @Body() dto: RecordMaintenanceDto,
  ): Promise<MaintenanceLogResponse> {
    return toMaintenanceLogResponse(await this.maintenance.record(droneId, dto));
  }

  @Get()
  async list(
    @Param('droneId', ParseUUIDPipe) droneId: string,
  ): Promise<MaintenanceLogResponse[]> {
    const logs = await this.maintenance.listByDrone(droneId);
    return logs.map(toMaintenanceLogResponse);
  }
}
