# SkyOps Mission Control

Internal tool for a commercial drone-services company: a **drone registry**, **mission
scheduling & lifecycle**, **maintenance logging**, and a **fleet-health report**, replacing
spreadsheets and email so maintenance windows and compliance are never missed.

**Stack:** NestJS 11 · TypeORM · PostgreSQL 16 · Vue 3 (Vite) · Jest + Testcontainers · Playwright.
Everything runs in Docker.

---

## Quick start

Prerequisites: Docker + Docker Compose. Nothing else is needed on the host.

```bash
docker compose up -d      # builds + starts postgres, backend, frontend, adminer
```

That's it. On first run the backend container **applies migrations and seeds** the database
(20 drones / 50 missions / 30 maintenance logs), then starts. Migrations and the seed both run on
every boot but are safe to repeat — the schema is migration-managed (`synchronize` is `false`
everywhere) and the seed skips itself if data already exists (`SEED_FORCE=true` to reseed).

- API: http://localhost:3000/api
- **API docs (Swagger UI): http://localhost:3000/api/docs**
- UI: http://localhost:5173
- DB admin (Adminer): http://localhost:8081 (server `postgres`, user/pass/db `skyops`)

### Running tests

```bash
# Unit tests (pure domain, no DB) — fast
docker compose exec backend npm test

# Integration tests (spins up a throwaway Postgres via Testcontainers, runs real migrations)
# Runs inside the container; Testcontainers drives the host Docker daemon through the
# socket mounted into the backend service (docker-compose.yml) — no host-level Node needed.
docker compose exec backend npm run test:integration

# Coverage — unit + integration in one run, boilerplate excluded (see "Coverage" below)
# 91% statements (97 tests).
docker compose exec backend npm run test:cov:full

# Frontend E2E (against the running stack, no mocking)
cd frontend && npm install && npm run test:e2e:install && npm run test:e2e
```

> Local (non-Docker) dev is also supported: `cd backend && npm install`, point `DB_HOST`
> at a Postgres, `npm run migration:run && npm run seed && npm run start:dev`.

---

## Architecture

A **modular monolith**. Each module (`drones`, `missions`, `maintenance`, `fleet-health`) is
split into layers with a **one-way dependency rule**:

```
controller → service → domain ← repository(adapter)
```

```
backend/src/
  common/            clock, domain-error hierarchy, global exception filter, pagination
  config/            data-source.ts (one TypeORM config for app + migration CLI)
  database/          migrations/ , seeds/
  modules/<name>/
    domain/          PURE: value objects, rich models, policies, repository PORTS
    infrastructure/  TypeORM entity, mapper (entity⇄domain), repository ADAPTERS, unit of work
    dto/             request/response contracts (≠ entity ≠ domain model)
    <name>.service.ts, <name>.controller.ts, <name>.module.ts
```

- **The `domain/` folder imports nothing from NestJS or TypeORM.** No `@Injectable`, no
  `@Column`. It's plain TypeScript you can unit-test in milliseconds. (`grep -r "typeorm\|@Injectable" src/modules/*/domain` returns nothing.)
- **Repositories are ports** — `abstract class DroneRepository` — bound to TypeORM adapters in
  the module. The service is handed the abstract class as its dependency and never learns which
  database backs it (Dependency Inversion).
- **Business rules live on the aggregates** (`Drone`, `Mission`), not in services. Services only
  orchestrate persistence and transactions.

---

## API reference

The full, always-current API contract is served as **interactive Swagger UI** from the running
stack:

> **http://localhost:3000/api/docs** — every endpoint with request/response schemas, enums, and
> "Try it out". Raw OpenAPI JSON is at `http://localhost:3000/api/docs-json`.

The spec is generated from the controllers and DTOs, so it never drifts from the code. Base path is
`/api`; all lists are paginated (`?page=&limit=`, max limit 100).

Errors are structured: `{ statusCode, code, message, path, timestamp }`. Codes are stable and
machine-readable (e.g. `INVALID_SERIAL_NUMBER`, `MISSION_TIME_OVERLAP`,
`DRONE_HAS_UPCOMING_MISSIONS`). Status mapping: validation → 400, not found → 404,
uniqueness/overlap/illegal-transition → 409, business precondition → 422.

---

## Key design decisions

1. **`flightHoursAtLastMaintenance` — a column the spec doesn't name.** Maintenance is due at
   "50 flight hours **or** 90 days, whichever first", but the spec only lists a *date* field. You
   can't convert an hours budget into a calendar date. So the drone carries both
   `next_maintenance_due_at` (date-based, = last service + 90 days) **and**
   `flight_hours_at_last_maintenance`; `isMaintenanceDue` OR's the two signals. Without this
   extra column the hour rule is unimplementable.

2. **Overlap is guaranteed by the database, not by an `if`.** A service-level overlap check
   races under concurrency. The real guarantee is a Postgres exclusion constraint:

   ```sql
   ALTER TABLE missions ADD CONSTRAINT missions_no_overlap
     EXCLUDE USING gist (
       drone_id WITH =,
       tstzrange(planned_start, planned_end, '[)') WITH &&
     ) WHERE (status IN ('PLANNED','PRE_FLIGHT_CHECK','IN_PROGRESS'));
   ```

   Postgres raises SQLSTATE `23P01`, which the global filter maps to **409**. The service keeps a
   pre-check purely for a friendly message; correctness comes from the DB. This is covered by an
   integration test that inserts two overlapping rows directly and asserts the `23P01` rejection.

3. **Flight hours are `numeric(8,2)`, never `float`.** Float accumulates rounding error, and the
   50-hour threshold is a real boundary. TypeORM returns `numeric` as a string, so a transformer
   parses it back to a number in one place, and `FlightHours` rounds every operation to 2 dp.

4. **Injectable `Clock`.** No `new Date()` in domain or services — the current time is passed in
   and services depend on a `Clock` port. Tests use `FixedClock` to freeze time, so a "cannot
   schedule in the past" rule doesn't produce flaky tests on the hour boundary.

5. **Row locks on transitions.** A mission transition mutates both the mission and the drone. It
   runs in one transaction (Unit of Work) with `SELECT … FOR UPDATE` on the rows, so two
   concurrent "start the same mission" requests are serialized — the second sees the drone already
   `IN_MISSION` and is rejected.

6. **Fleet-health is one aggregate query.** Status breakdown + average is a single scan using
   `COUNT(*) FILTER (WHERE …)` (Postgres-specific) — no N+1, no per-status round trips.

---


## OOP & design patterns

### Applied in the code (with a reason)

| Pattern | Where | Why here |
|---|---|---|
| **Rich Domain Model** | `Drone`, `Mission` — `startMission()`, `completeMission()`, `retire()`, `schedule()` | Rules live in the aggregate, not a fat service. The single most important structural decision. |
| **Value Object** | `SerialNumber`, `FlightHours`, `TimeWindow` | Immutable, self-validating, value equality — the antidote to primitive obsession. |
| **Repository + Dependency Inversion** | `abstract class *Repository` (port) + `TypeOrm*Repository` (adapter), bound by DI | Requested by name ("repository pattern, explicit queries"). Services don't import TypeORM. |
| **State Machine** | `MissionStateMachine` transition table | Adding a state is a table row, not an edit to an if/else chain (Open/Closed). |
| **Strategy** | `MaintenancePolicy` / `StandardMaintenancePolicy` | Isolates the interval rule; a per-type interval is a new subclass, wired in one line. |
| **Static Factory Method** | `Drone.register()`, `Mission.schedule()`, `SerialNumber.create()` | An invalid object can never be constructed — always-valid domain objects. |
| **Unit of Work** | `MissionUnitOfWork` / `MaintenanceUnitOfWork` over `DataSource.transaction` | Cross-aggregate writes are atomic; the service still never touches TypeORM. |
| **Adapter + test double** | `Clock` port → `SystemClock` / `FixedClock` | Deterministic time in tests. |
| **DTO + Mapper** | dto ≠ entity ≠ domain, `*.mapper.ts` | The API contract isn't chained to the DB schema. |
| **Read model (light CQRS)** | `FleetHealthReadRepository` | Reporting is a query concern answered by aggregate SQL, not by loading aggregates. |
| **Facade / Chain of Responsibility** | services front the controllers; Nest's pipe→guard→interceptor→filter pipeline | Controllers stay thin; validation & error mapping are cross-cutting. |


### TypeScript-specific notes

- **Ports are `abstract class`, not `interface`.** Interfaces don't exist at runtime and can't be
  a Nest DI token; an abstract class both carries the contract and is a usable token.
- `Drone.retire()` over `drone.status = 'RETIRED'` — tell, don't ask; state changes are guarded.
- No `any`; SQL rows are typed via `dataSource.query<Row[]>()`.

---

## Testing

The test pyramid — cheap, fast checks at the base; a few full-stack checks at the top:

| Layer       | Tooling                          | DB?             | What it tests                                              | Speed              |
| ----------- | -------------------------------- | --------------- | --------------------------------------------------------- | ------------------ |
| Unit        | Jest                             | ❌ none         | VOs, maintenance policy, state machine, overlap function  | very fast (ms)     |
| Integration | Testcontainers + real Postgres   | ✅ real         | mission lifecycle, overlap→409, DB-level guard, retire-guard | slow (container boot) |
| E2E         | Playwright vs docker-compose     | ✅ full stack   | five UI flows: happy path + business-rule guards          | slowest            |

- **Unit (Jest, no DB, ~1s):** value objects, `MaintenancePolicy` (both the 90-day and 50-hour
  paths + boundaries), `MissionStateMachine` (exhaustive 5×5), `TimeWindow` overlap, the `Drone`
  and `MaintenanceLog` aggregate rules, and `FleetHealthService` (mocked repositories). **82 tests.**
- **Integration (Testcontainers + real Postgres, real migrations):** the full mission lifecycle
  over HTTP (create → schedule → pre-flight → start → complete → verify drone state), the overlap
  409, the **DB-level `23P01` guarantee** bypassing the service, the retire guard, the maintenance
  recording flow (clock reset, hours-inconsistency 422, retired-drone 409), and the read-side
  queries (list filters, overview, drone history, fleet-health report). **15 tests.**
- **E2E (Playwright vs the running stack, no mocking):** the full happy path (register → schedule →
  transition through states → verify the drone rollup) plus the key business-rule guards driven
  through the UI — malformed serial rejected, overlapping mission refused, abort-with-reason, and
  the retire guard on a drone with an upcoming mission. **5 scenarios.**


---

## Performance notes

Indexes created by the migration:

```
uq_drones_serial_number                          unique serial lookups
idx_drones_next_maintenance_due (partial)        WHERE status <> 'RETIRED' — maintenance alerts
idx_missions_drone_planned_start                 a drone's mission history
idx_missions_status_planned_start                upcoming missions + status filter
idx_maintenance_drone_performed_at               a drone's maintenance history
missions_no_overlap (gist)                       the exclusion constraint doubles as a lookup index
```

Composite indexes put **equality before range** (`status`, then `planned_start`).

`EXPLAIN ANALYZE` of the fleet-health aggregate on the seed data:

```
Aggregate  (cost=16.00..16.01 rows=1) (actual time=0.025..0.026 rows=1)
  ->  Seq Scan on drones  (cost=0.00..13.00 rows=300) (actual time=0.004..0.005 rows=24)
Execution Time: 0.060 ms
```

With ~20 rows Postgres correctly prefers a sequential scan — the partial and composite indexes
earn their keep at fleet scale, which is where the query plans flip to index scans.

---

## Scaling notes (150 → 150,000 drones)

- **Pagination:** move list endpoints from offset to **keyset/cursor** pagination (deep offsets
  get slow).
- **Fleet health:** back it with a **materialized view** refreshed periodically, or maintain
  counters, instead of scanning on every request.
- **Maintenance alerts:** shift from on-read computation to an **event-driven / scheduled** job
  that precomputes due drones.
- **Missions:** **partition** the table by time; archive terminal missions out of the hot path.
- **Concurrency:** the exclusion constraint and row locks already make the write path correct
  under load; the next step is connection pooling limits and read replicas for the reporting side.
```
