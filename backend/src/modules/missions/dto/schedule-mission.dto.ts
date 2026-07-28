import { IsDateString, IsEnum, IsString, IsUUID } from 'class-validator';
import { MissionType } from '../domain/mission.enums';

export class ScheduleMissionDto {
  @IsString()
  name: string;

  @IsEnum(MissionType)
  type: MissionType;

  @IsUUID()
  droneId: string;

  @IsString()
  pilotName: string;

  @IsString()
  siteLocation: string;

  @IsDateString()
  plannedStart: string;

  @IsDateString()
  plannedEnd: string;
}
