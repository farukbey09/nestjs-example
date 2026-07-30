import { Controller, Get } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { FleetHealthReport, FleetHealthService } from './fleet-health.service';

@ApiTags('fleet-health')
@Controller('fleet-health')
export class FleetHealthController {
  constructor(private readonly fleetHealth: FleetHealthService) {}

  @Get()
  report(): Promise<FleetHealthReport> {
    return this.fleetHealth.report();
  }
}
