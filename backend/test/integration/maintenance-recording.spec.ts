import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { bootstrapIntegrationApp, IntegrationContext } from './test-app';

describe('Maintenance recording (integration, real Postgres)', () => {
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
      .send({ serialNumber: serial, model: 'PHANTOM_4' })
      .expect(201);
    return res.body.id;
  }

  it('records a service, resets the drone clocks, and lists the log', async () => {
    const droneId = await createDrone('SKY-MNT1-0001');

    const recorded = await api()
      .post(`/api/drones/${droneId}/maintenance-logs`)
      .send({
        type: 'ROUTINE_CHECK',
        technicianName: 'K. Tanaka',
        notes: 'Replaced propellers',
        flightHoursAtMaintenance: 0,
      })
      .expect(201);
    expect(recorded.body.type).toBe('ROUTINE_CHECK');
    expect(recorded.body.technicianName).toBe('K. Tanaka');
    expect(recorded.body.notes).toBe('Replaced propellers');

    // The drone's maintenance clocks are reset and it stays AVAILABLE.
    const drone = await api().get(`/api/drones/${droneId}`).expect(200);
    expect(drone.body.status).toBe('AVAILABLE');
    expect(drone.body.lastMaintenanceAt).not.toBeNull();
    expect(drone.body.maintenanceDue).toBe(false);
    expect(new Date(drone.body.nextMaintenanceDueAt).getTime()).toBeGreaterThan(Date.now());

    // The log shows up under the drone.
    const logs = await api().get(`/api/drones/${droneId}/maintenance-logs`).expect(200);
    expect(logs.body).toHaveLength(1);
    expect(logs.body[0].id).toBe(recorded.body.id);
  });

  it('rejects hours inconsistent with the drone total (422)', async () => {
    const droneId = await createDrone('SKY-MNT2-0002');

    // Fresh drone has 0 flight hours; reporting 50h is well beyond the 1h tolerance.
    const res = await api()
      .post(`/api/drones/${droneId}/maintenance-logs`)
      .send({ type: 'MOTOR_REPAIR', technicianName: 'L. Novak', flightHoursAtMaintenance: 50 })
      .expect(422);
    expect(res.body.code).toBe('MAINTENANCE_HOURS_INCONSISTENT');
  });

  it('rejects servicing a retired drone (409)', async () => {
    const droneId = await createDrone('SKY-MNT3-0003');
    await api().post(`/api/drones/${droneId}/retire`).expect(200);

    const res = await api()
      .post(`/api/drones/${droneId}/maintenance-logs`)
      .send({ type: 'FULL_OVERHAUL', technicianName: 'P. Osei', flightHoursAtMaintenance: 0 })
      .expect(409);
    expect(res.body.code).toBe('DRONE_RETIRED');
  });
});
