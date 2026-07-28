import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { QueryFailedError } from 'typeorm';
import { DomainError, DomainErrorKind } from '../errors/domain-error';

interface ErrorBody {
  statusCode: number;
  code: string;
  message: string | string[];
  path: string;
  timestamp: string;
}

const KIND_TO_STATUS: Record<DomainErrorKind, number> = {
  VALIDATION: HttpStatus.BAD_REQUEST,
  NOT_FOUND: HttpStatus.NOT_FOUND,
  CONFLICT: HttpStatus.CONFLICT,
  RULE_VIOLATION: HttpStatus.UNPROCESSABLE_ENTITY,
};

// Postgres SQLSTATE codes we translate into meaningful HTTP responses.
const PG_EXCLUSION_VIOLATION = '23P01'; // overlapping mission (EXCLUDE constraint)
const PG_UNIQUE_VIOLATION = '23505'; // duplicate serial number

/**
 * One place that turns every thrown error into a structured response.
 * Domain errors carry their own semantics; DB constraint violations are the
 * *guarantee* behind some rules (overlap, uniqueness) and are mapped here too.
 */
@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(GlobalExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    const body = this.toErrorBody(exception, request.url);
    if (body.statusCode >= 500) {
      this.logger.error(exception);
    }
    response.status(body.statusCode).json(body);
  }

  private toErrorBody(exception: unknown, path: string): ErrorBody {
    const base = { path, timestamp: new Date().toISOString() };

    if (exception instanceof DomainError) {
      return {
        ...base,
        statusCode: KIND_TO_STATUS[exception.kind],
        code: exception.code,
        message: exception.message,
      };
    }

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const res = exception.getResponse();
      const message =
        typeof res === 'string'
          ? res
          : ((res as { message?: string | string[] }).message ?? exception.message);
      return { ...base, statusCode: status, code: this.httpCode(status), message };
    }

    if (exception instanceof QueryFailedError) {
      const pgCode = (exception as QueryFailedError & { code?: string }).code;
      if (pgCode === PG_EXCLUSION_VIOLATION) {
        return {
          ...base,
          statusCode: HttpStatus.CONFLICT,
          code: 'MISSION_TIME_OVERLAP',
          message: 'The drone already has a mission overlapping this time window.',
        };
      }
      if (pgCode === PG_UNIQUE_VIOLATION) {
        return {
          ...base,
          statusCode: HttpStatus.CONFLICT,
          code: 'DUPLICATE_RESOURCE',
          message: 'A resource with the same unique key already exists.',
        };
      }
    }

    return {
      ...base,
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      code: 'INTERNAL_ERROR',
      message: 'An unexpected error occurred.',
    };
  }

  private httpCode(status: number): string {
    return HttpStatus[status] ?? 'HTTP_ERROR';
  }
}
