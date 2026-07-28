import { IsEnum, IsString } from 'class-validator';
import { DroneModel } from '../domain/drone.enums';

/** API contract for registering a drone. Serial format is checked by the VO. */
export class CreateDroneDto {
  @IsString()
  serialNumber: string;

  @IsEnum(DroneModel)
  model: DroneModel;
}
