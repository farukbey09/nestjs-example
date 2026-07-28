import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { bootstrapIntegrationApp, futureWindow, IntegrationContext } from './test-app';

describe('Mission lifecycle (integration, real Postgres)', () => {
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

  async function createDrone(serial: string): Promise<string> {
    const res = await api()
      .post('/api/drones')
      .send({ serialNumber: serial, model: 'MATRICE_300' })
      .expect(201);
    return res.body.id;
  }

  it('runs create drone → schedule → transition → complete and updates drone state', async () => {
    const droneId = await createDrone('SKY-LIFE-0001');
    const win = futureWindow(3);

    const scheduled = await api()
      .post('/api/missions')
      .send({
        name: 'Turbine sweep',
        type: 'WIND_TURBINE_INSPECTION',
        droneId,
        pilotName: 'Ada',
        siteLocation: 'Farm 9',
        plannedStart: win.start,
        plannedEnd: win.end,
      })
      .expect(201);
    const missionId = scheduled.body.id;
    expect(scheduled.body.status).toBe('PLANNED');

    // Illegal skip is rejected.
    await api().post(`/api/missions/${missionId}/complete`).send({ flightHours: 1 }).expect(409);

    await api().post(`/api/missions/${missionId}/pre-flight-check`).expect(200);

    const started = await api().post(`/api/missions/${missionId}/start`).expect(200);
    expect(started.body.status).toBe('IN_PROGRESS');

    // While in progress the drone reflects it is flying.
    const midDrone = await api().get(`/api/drones/${droneId}`).expect(200);
    expect(midDrone.body.status).toBe('IN_MISSION');

    const completed = await api()
      .post(`/api/missions/${missionId}/complete`)
      .send({ flightHours: 4.25 })
      .expect(200);
    expect(completed.body.status).toBe('COMPLETED');
    expect(completed.body.flightHoursLogged).toBe(4.25);

    const finalDrone = await api().get(`/api/drones/${droneId}`).expect(200);
    expect(finalDrone.body.status).toBe('AVAILABLE');
    expect(finalDrone.body.totalFlightHours).toBe(4.25);
  });

  it('rejects an overlapping mission for the same drone with 409', async () => {
    const droneId = await createDrone('SKY-OVLP-0001');
    const win = futureWindow(7);

    await api()
      .post('/api/missions')
      .send({
        name: 'M1',
        type: 'SOLAR_PANEL_SURVEY',
        droneId,
        pilotName: 'P',
        siteLocation: 'S',
        plannedStart: win.start,
        plannedEnd: win.end,
      })
      .expect(201);

    const overlapStart = new Date(new Date(win.start).getTime() + 30 * 60 * 1000).toISOString();
    const overlapEnd = new Date(new Date(win.end).getTime() + 30 * 60 * 1000).toISOString();
    const res = await api()
      .post('/api/missions')
      .send({
        name: 'M2',
        type: 'SOLAR_PANEL_SURVEY',
        droneId,
        pilotName: 'P',
        siteLocation: 'S',
        plannedStart: overlapStart,
        plannedEnd: overlapEnd,
      })
      .expect(409);
    expect(res.body.code).toBe('MISSION_TIME_OVERLAP');
  });

  it('is guaranteed at the DB level by the exclusion constraint (bypassing the service)', async () => {
    const droneId = await createDrone('SKY-DBEX-0001');
    const dataSource = app.get(DataSource);
    const win = futureWindow(9);

    const insert = (id: string) =>
      dataSource.query(
        `INSERT INTO missions (id, name, type, drone_id, pilot_name, site_location, planned_start, planned_end, status, created_at)
         VALUES ($1,'x','SOLAR_PANEL_SURVEY',$2,'p','s',$3,$4,'PLANNED', now())`,
        [id, droneId, win.start, win.end],
      );

    await insert(crypto.randomUUID());
    // Second overlapping active insert must be rejected by Postgres (SQLSTATE 23P01).
    await expect(insert(crypto.randomUUID())).rejects.toMatchObject({ code: '23P01' });
  });

  it('blocks retiring a drone that has upcoming missions', async () => {
    const droneId = await createDrone('SKY-RETG-0001');
    const win = futureWindow(11);
    await api()
      .post('/api/missions')
      .send({
        name: 'future',
        type: 'POWER_LINE_PATROL',
        droneId,
        pilotName: 'P',
        siteLocation: 'S',
        plannedStart: win.start,
        plannedEnd: win.end,
      })
      .expect(201);

    const res = await api().post(`/api/drones/${droneId}/retire`).expect(409);
    expect(res.body.code).toBe('DRONE_HAS_UPCOMING_MISSIONS');
  });
});
