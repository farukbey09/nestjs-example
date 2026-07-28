import { IsEnum, IsOptional } from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination.dto';
import { DroneStatus } from '../domain/drone.enums';

export class DroneQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsEnum(DroneStatus)
  status?: DroneStatus;
}
