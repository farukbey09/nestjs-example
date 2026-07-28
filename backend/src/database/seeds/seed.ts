import 'reflect-metadata';
import dataSource from '../../config/data-source';
import { DroneEntity } from '../../modules/drones/infrastructure/drone.entity';
import { MissionEntity } from '../../modules/missions/infrastructure/mission.entity';
import { MaintenanceLogEntity } from '../../modules/maintenance/infrastructure/maintenance-log.entity';
import { DroneModel, DroneStatus } from '../../modules/drones/domain/drone.enums';
import { StandardMaintenancePolicy } from '../../modules/drones/domain/maintenance-policy';
import { MissionStatus, MissionType } from '../../modules/missions/domain/mission.enums';
import { MaintenanceType } from '../../modules/maintenance/domain/maintenance.enums';

/**
 * Deterministic seed (fixed PRNG) so E2E runs see identical data every time.
 * Realistic volumes: 20 drones / 50 missions / 30 maintenance logs.
 * Active future missions are placed on distinct days per drone so they never
 * violate the overlap exclusion constraint.
 */
const DRONE_COUNT = 20;
const MISSION_COUNT = 50;
const MAINTENANCE_COUNT = 30;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rand = mulberry32(20260728);
const randInt = (min: number, max: number) => min + Math.floor(rand() * (max - min + 1));
const round2 = (n: number) => Math.round(n * 100) / 100;
const pick = <T>(arr: readonly T[]): T => arr[Math.floor(rand() * arr.length)];

const MODELS = Object.values(DroneModel);
const MISSION_TYPES = Object.values(MissionType);
const MAINTENANCE_TYPES = Object.values(MaintenanceType);
const PILOTS = ['Ada Lovelace', 'Chuck Yeager', 'Amelia Earhart', 'Yuri Gagarin', 'Sally Ride'];
const SITES = ['North Sea Wind Farm 3', 'Solar Field Alpha', 'Grid Line 42', 'Coastal Array 7'];
const TECHS = ['M. Rodriguez', 'K. Tanaka', 'L. Novak', 'P. Osei'];

const base36 = (n: number, len: number) => n.toString(36).toUpperCase().padStart(len, '0');
const serialFor = (i: number) => `SKY-${base36(1000 + i, 4)}-${base36(4000 + i * 7, 4)}`;

async function main(): Promise<void> {
  const policy = new StandardMaintenancePolicy();
  await dataSource.initialize();

  // Idempotent by default: skip if the fleet is already seeded, so `docker
  // compose up` can run this on every boot without wiping data. Set
  // SEED_FORCE=true to truncate and reseed from scratch.
  const [{ count }] = await dataSource.query<Array<{ count: string }>>(
    'SELECT COUNT(*) AS count FROM drones',
  );
  if (Number(count) > 0 && process.env.SEED_FORCE !== 'true') {
    console.log(`Skipping seed: ${count} drones already present (set SEED_FORCE=true to reseed).`);
    await dataSource.destroy();
    return;
  }

  await dataSource.query('TRUNCATE "maintenance_logs", "missions", "drones" RESTART IDENTITY CASCADE');

  const now = new Date();
  const midnight = new Date(now);
  midnight.setUTCHours(0, 0, 0, 0);

  // --- drones ---
  const drones: DroneEntity[] = [];
  for (let i = 0; i < DRONE_COUNT; i++) {
    const registeredAt = new Date(now.getTime() - randInt(120, 600) * MS_PER_DAY);
    const total = round2(randInt(0, 260) + rand());
    const lastMaintenanceAt =
      rand() < 0.7 ? new Date(now.getTime() - randInt(1, 120) * MS_PER_DAY) : null;
    const flightHoursAtLastMaintenance = round2(Math.max(0, total - randInt(0, 55)));
    const status = pick([
      DroneStatus.AVAILABLE,
      DroneStatus.AVAILABLE,
      DroneStatus.AVAILABLE,
      DroneStatus.MAINTENANCE,
      DroneStatus.RETIRED,
    ]);

    const d = new DroneEntity();
    d.id = crypto.randomUUID();
    d.serialNumber = serialFor(i);
    d.model = MODELS[i % MODELS.length];
    d.status = status;
    d.totalFlightHours = total;
    d.lastMaintenanceAt = lastMaintenanceAt;
    d.flightHoursAtLastMaintenance = flightHoursAtLastMaintenance;
    d.nextMaintenanceDueAt = policy.nextDueDate(lastMaintenanceAt ?? registeredAt);
    d.registeredAt = registeredAt;
    drones.push(d);
  }
  await dataSource.getRepository(DroneEntity).save(drones);

  // Only AVAILABLE/active drones get missions (retired/maintenance drones don't fly).
  const flyable = drones.filter((d) => d.status !== DroneStatus.RETIRED);

  // --- missions ---
  const missions: MissionEntity[] = [];
  for (let i = 0; i < MISSION_COUNT; i++) {
    const drone = flyable[i % flyable.length];
    const isPast = i < 25;
    const dayShift = isPast ? -(i + 1) : i - 24; // distinct day per (drone, index)
    const start = new Date(midnight.getTime() + dayShift * MS_PER_DAY);
    start.setUTCHours(9 + (i % 6), 0, 0, 0);
    const end = new Date(start.getTime() + randInt(1, 3) * 60 * 60 * 1000);

    const m = new MissionEntity();
    m.id = crypto.randomUUID();
    m.name = `${pick(MISSION_TYPES).replace(/_/g, ' ')} #${i + 1}`;
    m.type = pick(MISSION_TYPES);
    m.droneId = drone.id;
    m.pilotName = pick(PILOTS);
    m.siteLocation = pick(SITES);
    m.plannedStart = start;
    m.plannedEnd = end;

    if (isPast) {
      const aborted = rand() < 0.2;
      m.status = aborted ? MissionStatus.ABORTED : MissionStatus.COMPLETED;
      m.actualStart = start;
      m.actualEnd = end;
      m.flightHoursLogged = aborted ? null : round2((end.getTime() - start.getTime()) / 3_600_000);
      m.abortReason = aborted ? 'Weather conditions exceeded safety limits' : null;
    } else {
      m.status = rand() < 0.7 ? MissionStatus.PLANNED : MissionStatus.PRE_FLIGHT_CHECK;
      m.actualStart = null;
      m.actualEnd = null;
      m.flightHoursLogged = null;
      m.abortReason = null;
    }
    m.createdAt = new Date(start.getTime() - randInt(1, 10) * MS_PER_DAY);
    missions.push(m);
  }
  await dataSource.getRepository(MissionEntity).save(missions);

  // --- maintenance logs ---
  const logs: MaintenanceLogEntity[] = [];
  for (let i = 0; i < MAINTENANCE_COUNT; i++) {
    const drone = drones[i % drones.length];
    const l = new MaintenanceLogEntity();
    l.id = crypto.randomUUID();
    l.droneId = drone.id;
    l.type = pick(MAINTENANCE_TYPES);
    l.technicianName = pick(TECHS);
    l.notes = rand() < 0.5 ? 'Routine service completed, no anomalies.' : null;
    l.performedAt = new Date(now.getTime() - randInt(1, 200) * MS_PER_DAY);
    l.flightHoursAtMaintenance = round2(Math.max(0, drone.totalFlightHours - randInt(0, 40)));
    logs.push(l);
  }
  await dataSource.getRepository(MaintenanceLogEntity).save(logs);

  console.log(
    `Seeded ${drones.length} drones, ${missions.length} missions, ${logs.length} maintenance logs.`,
  );
  await dataSource.destroy();
}

main().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
