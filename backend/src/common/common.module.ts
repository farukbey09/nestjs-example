import { Global, Module } from '@nestjs/common';
import { Clock } from './clock/clock';
import { SystemClock } from './clock/system-clock';
import { MaintenancePolicy, StandardMaintenancePolicy } from '../modules/drones/domain/maintenance-policy';

/**
 * Wires the cross-cutting domain ports to their production adapters, once.
 * `@Global` so every feature module can inject Clock / MaintenancePolicy without
 * re-declaring them. Swapping either (a FixedClock in tests, a different policy
 * for a live-session feature) is a one-line change here.
 */
@Global()
@Module({
  providers: [
    { provide: Clock, useClass: SystemClock },
    { provide: MaintenancePolicy, useClass: StandardMaintenancePolicy },
  ],
  exports: [Clock, MaintenancePolicy],
})
export class CommonModule {}
