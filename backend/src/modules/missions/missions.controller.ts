import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { PaginatedResult, paginated } from '../../common/dto/pagination.dto';
import { MissionsService } from './missions.service';
import { MissionQueryDto } from './dto/mission-query.dto';
import { MissionResponse, toMissionResponse } from './dto/mission-response.dto';
import { AbortMissionDto, CompleteMissionDto } from './dto/mission-transition.dto';
import { ScheduleMissionDto } from './dto/schedule-mission.dto';

@ApiTags('missions')
@Controller('missions')
export class MissionsController {
  constructor(private readonly missions: MissionsService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  async schedule(@Body() dto: ScheduleMissionDto): Promise<MissionResponse> {
    return toMissionResponse(await this.missions.schedule(dto));
  }

  @Get()
  async list(@Query() query: MissionQueryDto): Promise<PaginatedResult<MissionResponse>> {
    const { items, total } = await this.missions.list(query);
    return paginated(items.map(toMissionResponse), total, query);
  }

  @Get('overview')
  async overview() {
    const { upcoming, recent } = await this.missions.overview();
    return {
      upcoming: upcoming.map(toMissionResponse),
      recent: recent.map(toMissionResponse),
    };
  }

  @Get(':id')
  async get(@Param('id', ParseUUIDPipe) id: string): Promise<MissionResponse> {
    return toMissionResponse(await this.missions.getById(id));
  }

  @Post(':id/pre-flight-check')
  @HttpCode(HttpStatus.OK)
  async preFlight(@Param('id', ParseUUIDPipe) id: string): Promise<MissionResponse> {
    return toMissionResponse(await this.missions.beginPreFlightCheck(id));
  }

  @Post(':id/start')
  @HttpCode(HttpStatus.OK)
  async start(@Param('id', ParseUUIDPipe) id: string): Promise<MissionResponse> {
    return toMissionResponse(await this.missions.start(id));
  }

  @Post(':id/complete')
  @HttpCode(HttpStatus.OK)
  async complete(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CompleteMissionDto,
  ): Promise<MissionResponse> {
    return toMissionResponse(await this.missions.complete(id, dto.flightHours));
  }

  @Post(':id/abort')
  @HttpCode(HttpStatus.OK)
  async abort(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AbortMissionDto,
  ): Promise<MissionResponse> {
    return toMissionResponse(await this.missions.abort(id, dto.reason));
  }
}
