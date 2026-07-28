import type {
  Drone,
  DroneDetail,
  FleetHealth,
  MaintenanceLog,
  Mission,
  MissionStatus,
  MissionType,
  Paginated,
} from './types';

const BASE = `${import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:3000'}/api`;

/** Thrown for any non-2xx response, carrying the backend's structured error. */
export class ApiRequestError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    const message = Array.isArray(body.message) ? body.message.join(', ') : (body.message ?? res.statusText);
    throw new ApiRequestError(res.status, body.code ?? 'ERROR', message);
  }
  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

const qs = (params: Record<string, string | number | undefined>) => {
  const entries = Object.entries(params).filter(([, v]) => v !== undefined && v !== '');
  return entries.length ? `?${new URLSearchParams(entries as [string, string][]).toString()}` : '';
};

export const api = {
  fleetHealth: () => request<FleetHealth>('/fleet-health'),

  listDrones: (params: { page?: number; limit?: number; status?: string } = {}) =>
    request<Paginated<Drone>>(`/drones${qs(params)}`),
  getDrone: (id: string) => request<DroneDetail>(`/drones/${id}`),
  createDrone: (body: { serialNumber: string; model: string }) =>
    request<Drone>('/drones', { method: 'POST', body: JSON.stringify(body) }),
  retireDrone: (id: string) => request<Drone>(`/drones/${id}/retire`, { method: 'POST' }),

  listMissions: (
    params: {
      page?: number;
      limit?: number;
      status?: MissionStatus;
      type?: MissionType;
      droneId?: string;
      from?: string;
      to?: string;
    } = {},
  ) => request<Paginated<Mission>>(`/missions${qs(params)}`),
  missionsOverview: () => request<{ upcoming: Mission[]; recent: Mission[] }>('/missions/overview'),
  scheduleMission: (body: {
    name: string;
    type: MissionType;
    droneId: string;
    pilotName: string;
    siteLocation: string;
    plannedStart: string;
    plannedEnd: string;
  }) => request<Mission>('/missions', { method: 'POST', body: JSON.stringify(body) }),
  missionTransition: (
    id: string,
    action: 'pre-flight-check' | 'start' | 'complete' | 'abort',
    body?: Record<string, unknown>,
  ) =>
    request<Mission>(`/missions/${id}/${action}`, {
      method: 'POST',
      body: body ? JSON.stringify(body) : undefined,
    }),

  listMaintenance: (droneId: string) =>
    request<MaintenanceLog[]>(`/drones/${droneId}/maintenance-logs`),
  recordMaintenance: (
    droneId: string,
    body: { type: string; technicianName: string; notes?: string; flightHoursAtMaintenance: number },
  ) =>
    request<MaintenanceLog>(`/drones/${droneId}/maintenance-logs`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),
};
