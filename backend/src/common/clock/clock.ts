/**
 * Clock PORT. Abstract class (not interface) so it can be a DI token.
 * Domain code never calls `new Date()` — the current time is passed in — but
 * services depend on this port so tests can freeze time (see FixedClock).
 */
export abstract class Clock {
  abstract now(): Date;
}
