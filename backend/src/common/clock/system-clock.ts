import { Injectable } from '@nestjs/common';
import { Clock } from './clock';

/** Production adapter: the real wall clock. */
@Injectable()
export class SystemClock extends Clock {
  now(): Date {
    return new Date();
  }
}
