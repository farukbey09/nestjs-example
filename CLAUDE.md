# SkyOps Mission Control — Engineering Conventions

Internal fleet tool: drone registry, mission scheduling, maintenance logging, fleet-health report.
Stack: NestJS 11 + TypeORM + PostgreSQL 16 + Vue 3. Everything runs in Docker.

## Non-negotiables

- **Schema is migration-managed.** `synchronize` is `false` everywhere. Never turn it on.
- **Docker-first.** No host-level Postgres/Node assumptions. Dev + run happen in containers.
- **Every file must be defensible.** If you can't explain "why is this like this?" in one sentence, simplify it.

## Architecture (per module: drones, missions, maintenance, fleet-health)

Dependency direction is one-way: `controller → service → domain ← repository`.

```
modules/<name>/
  domain/          # PURE. No @Injectable, no @Column, no typeorm import. Behavior lives here.
  infrastructure/  # TypeORM entity (schema) + mapper (entity⇄domain) + repository adapter
  dto/             # API contract. DTO ≠ Entity ≠ Domain model — three separate things.
  <name>.service.ts     # orchestration + transactions (Unit of Work). No business rules.
  <name>.controller.ts  # HTTP only: validation pipe, status codes, pagination.
  <name>.module.ts      # binds repository PORT (abstract class) → TypeORM ADAPTER via DI.
```

## OOP rules (this is High-weighted in evaluation — hold the line)

- **Rich domain model.** Business rules live inside `Drone` / `Mission` (`startMission()`,
  `completeMission(hours)`, `retire()`), never in the service. No anemic entity + fat service.
- **Value Objects for primitives.** `SerialNumber`, `FlightHours`, `TimeWindow` — immutable,
  self-validating, equality by value. No primitive obsession.
- **Ports are `abstract class`, not `interface`.** TS interfaces don't exist at runtime, so they
  can't be DI tokens. `abstract class DroneRepository` is the port; `TypeOrmDroneRepository` the adapter.
- **Static factory methods** (`Drone.register(...)`, `Mission.schedule(...)`) so an invalid object
  can never be constructed — always-valid domain objects.
- **Tell, don't ask.** `drone.retire()` ✅ — never `drone.status = 'RETIRED'` from outside.
- **Injectable Clock.** No `new Date()` in domain/services; inject `Clock` so tests are deterministic.
- No `any`. Minimize `as`. Prefer `unknown` + type guards. Name every magic number.

## Business rules that must hold (from the case)

- Serial format `SKY-XXXX-XXXX` (X alphanumeric), unique.
- Maintenance due = 50 flight hours OR 90 days, whichever first. Track
  `flight_hours_at_last_maintenance` (a column the spec omits but the hour-threshold needs).
- Only AVAILABLE drones can be assigned. A drone with upcoming missions cannot be retired.
- Mission lifecycle: PLANNED → PRE_FLIGHT_CHECK → IN_PROGRESS → COMPLETED, ABORTED from any pre-complete state.
- No overlapping missions per drone — enforced by a Postgres `EXCLUDE USING gist` constraint (the DB is the guarantee; the service pre-check is only for a friendly message).
- Missions cannot be scheduled in the past. Aborting requires a reason.
- Flight hours are `numeric(8,2)`, never float.

## Testing

- Unit (Jest, no DB): VOs, maintenance policy, state machine (exhaustive), overlap function.
- Integration (Testcontainers + real Postgres, migrations run): mission lifecycle, overlap→409, retire-guard.
- E2E (Playwright vs docker-compose, no mocks): one full user flow.
