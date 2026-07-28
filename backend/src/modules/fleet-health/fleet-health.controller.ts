import { Controller, Get } from '@nestjs/common';
import { FleetHealthReport, FleetHealthService } from './fleet-health.service';

@Controller('fleet-health')
export class FleetHealthController {
  constructor(private readonly fleetHealth: FleetHealthService) {}

  @Get()
  report(): Promise<FleetHealthReport> {
    return this.fleetHealth.report();
  }
}
