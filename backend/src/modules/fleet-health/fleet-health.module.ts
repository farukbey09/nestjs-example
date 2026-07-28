import { Module } from '@nestjs/common';
import { MissionsModule } from '../missions/missions.module';
import { FleetHealthReadRepository } from './domain/fleet-health.read-repository';
import { FleetHealthController } from './fleet-health.controller';
import { FleetHealthService } from './fleet-health.service';
import { TypeOrmFleetHealthReadRepository } from './infrastructure/typeorm-fleet-health.read-repository';

@Module({
  imports: [MissionsModule],
  controllers: [FleetHealthController],
  providers: [
    FleetHealthService,
    { provide: FleetHealthReadRepository, useClass: TypeOrmFleetHealthReadRepository },
  ],
})
export class FleetHealthModule {}
