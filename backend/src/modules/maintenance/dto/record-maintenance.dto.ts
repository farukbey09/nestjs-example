import { IsEnum, IsNumber, IsOptional, IsString, Min } from 'class-validator';
import { MaintenanceType } from '../domain/maintenance.enums';

export class RecordMaintenanceDto {
  @IsEnum(MaintenanceType)
  type: MaintenanceType;

  @IsString()
  technicianName: string;

  @IsOptional()
  @IsString()
  notes?: string;

  @IsNumber()
  @Min(0)
  flightHoursAtMaintenance: number;
}
