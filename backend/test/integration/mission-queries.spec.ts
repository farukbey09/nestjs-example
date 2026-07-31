import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { bootstrapIntegrationApp, futureWindow, IntegrationContext } from './test-app';

/**
 * Exercises the read-side query methods of the mission repository (list with
 * every filter, findById, findByDroneId, findUpcoming, findRecent,
 * countStartingBetween) and the fleet-health read repository — the paths the
 * lifecycle test never touches. Runs against a dedicated, isolated Postgres.
 */
describe('Mission queries & fleet-health (integration, real Postgres)', () => {
  let ctx: IntegrationContext;
  let app: INestApplication;

  beforeAll(async () => {
    ctx = await bootstrapIntegrationApp();
    app = ctx.app;
  });

  afterAll(async () => {
    await ctx?.close();
  });

  const api = () => request(app.getHttpServer());
  const DAY_MS = 24 * 60 * 60 * 1000;

  async function createDrone(serial: string): Promise<string> {
    const res = await api()
      .post('/api/drones')
      .send({ serialNumber: serial, model: 'MATRICE_300' })
      .expect(201);
    return res.body.id;
  }

  async function schedule(droneId: string, type: string, dayOffset: number): Promise<string> {
    const win = futureWindow(dayOffset);
    const res = await api()
      .post('/api/missions')
      .send({
        name: `${type} d${dayOffset}`,
        type,
        droneId,
        pilotName: 'Ada',
        siteLocation: 'Site',
        plannedStart: win.start,
        plannedEnd: win.end,
      })
      .expect(201);
    return res.body.id;
  }

  let droneA: string;
  let droneB: string;
  let missionA3: string;

  beforeAll(async () => {
    droneA = await createDrone('SKY-QRY1-0001');
    droneB = await createDrone('SKY-QRY2-0002');
    // Distinct days per drone → no overlap-constraint violation.
    missionA3 = await schedule(droneA, 'WIND_TURBINE_INSPECTION', 3);
    await schedule(droneA, 'SOLAR_PANEL_SURVEY', 5);
    await schedule(droneA, 'POWER_LINE_PATROL', 7);
    await schedule(droneB, 'WIND_TURBINE_INSPECTION', 4);
  });

  it('finds a mission by id', async () => {
    const res = await api().get(`/api/missions/${missionA3}`).expect(200);
    expect(res.body.id).toBe(missionA3);
    expect(res.body.status).toBe('PLANNED');
  });

  it('filters the list by droneId', async () => {
    const res = await api().get(`/api/missions?droneId=${droneA}`).expect(200);
    expect(res.body.total).toBe(3);
    expect(res.body.items.every((m: { droneId: string }) => m.droneId === droneA)).toBe(true);
  });

  it('filters the list by status', async () => {
    const res = await api().get('/api/missions?status=PLANNED').expect(200);
    expect(res.body.total).toBe(4);
    expect(res.body.items.every((m: { status: string }) => m.status === 'PLANNED')).toBe(true);
  });

  it('filters the list by type', async () => {
    const res = await api().get('/api/missions?type=WIND_TURBINE_INSPECTION').expect(200);
    expect(res.body.total).toBe(2);
  });

  it('filters the list by a planned-start date range', async () => {
    const from = new Date(Date.now() + 4 * DAY_MS);
    from.setUTCHours(0, 0, 0, 0);
    const to = new Date(Date.now() + 6 * DAY_MS);
    to.setUTCHours(0, 0, 0, 0);
    const res = await api()
      .get(`/api/missions?from=${from.toISOString()}&to=${to.toISOString()}`)
      .expect(200);
    // Missions on day+4 and day+5 fall inside [from, to); day+3 and day+7 do not.
    expect(res.body.total).toBe(2);
  });

  it('returns upcoming (asc) and recent missions in the overview', async () => {
    const res = await api().get('/api/missions/overview').expect(200);
    expect(res.body.upcoming).toHaveLength(4);
    expect(res.body.recent.length).toBeGreaterThan(0);
    const starts = res.body.upcoming.map((m: { plannedStart: string }) =>
      new Date(m.plannedStart).getTime(),
    );
    expect(starts).toEqual([...starts].sort((a, b) => a - b)); // ascending
  });

  it('exposes a drone mission history via the detail endpoint', async () => {
    const res = await api().get(`/api/drones/${droneA}`).expect(200);
    expect(res.body.missions).toHaveLength(3);
  });

  it('assembles the fleet-health report', async () => {
    const res = await api().get('/api/fleet-health').expect(200);
    expect(res.body.total).toBe(2); // two drones created here
    expect(res.body.byStatus.AVAILABLE).toBe(2);
    expect(typeof res.body.missionsNext24h).toBe('number');
    expect(Array.isArray(res.body.overdueMaintenance)).toBe(true);
  });
});
