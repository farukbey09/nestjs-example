/**
 * Domain error hierarchy — framework-free (no Nest import), so it can be thrown
 * from the pure domain layer. The `kind` is mapped to an HTTP status by the
 * global exception filter; the domain never knows about HTTP.
 *
 *   VALIDATION      → 400  (a value is malformed)
 *   NOT_FOUND       → 404
 *   CONFLICT        → 409  (uniqueness / overlap / illegal state transition)
 *   RULE_VIOLATION  → 422  (a business precondition is not met)
 */
export type DomainErrorKind = 'VALIDATION' | 'NOT_FOUND' | 'CONFLICT' | 'RULE_VIOLATION';

export abstract class DomainError extends Error {
  abstract readonly kind: DomainErrorKind;

  /** Machine-readable, stable code, e.g. 'INVALID_SERIAL_NUMBER'. */
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.code = code;
    this.name = new.target.name;
  }
}

export class ValidationError extends DomainError {
  readonly kind = 'VALIDATION' as const;
}

export class NotFoundError extends DomainError {
  readonly kind = 'NOT_FOUND' as const;
}

export class ConflictError extends DomainError {
  readonly kind = 'CONFLICT' as const;
}

export class RuleViolationError extends DomainError {
  readonly kind = 'RULE_VIOLATION' as const;
}
