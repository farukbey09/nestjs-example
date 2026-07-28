import { IsNumber, IsString, Min } from 'class-validator';

/** Body for POST /missions/:id/complete — the flight hours to log. */
export class CompleteMissionDto {
  @IsNumber()
  @Min(0)
  flightHours: number;
}

/** Body for POST /missions/:id/abort — a reason is mandatory. */
export class AbortMissionDto {
  @IsString()
  reason: string;
}
