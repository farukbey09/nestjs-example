// Mirrors the backend response DTOs. Single source of truth for the UI's shapes.

export type DroneModel = 'PHANTOM_4' | 'MATRICE_300' | 'MAVIC_3_ENTERPRISE';
export type DroneStatus = 'AVAILABLE' | 'IN_MISSION' | 'MAINTENANCE' | 'RETIRED';
export type MissionType =
  | 'WIND_TURBINE_INSPECTION'
  | 'SOLAR_PANEL_SURVEY'
  | 'POWER_LINE_PATROL';
export type MissionStatus =
  | 'PLANNED'
  | 'PRE_FLIGHT_CHECK'
  | 'IN_PROGRESS'
  | 'COMPLETED'
  | 'ABORTED';
export type MaintenanceType =
  | 'ROUTINE_CHECK'
  | 'BATTERY_REPLACEMENT'
  | 'MOTOR_REPAIR'
  | 'FIRMWARE_UPDATE'
  | 'FULL_OVERHAUL';

export interface Drone {
  id: string;
  serialNumber: string;
  model: DroneModel;
  status: DroneStatus;
  totalFlightHours: number;
  lastMaintenanceAt: string | null;
  nextMaintenanceDueAt: string;
  maintenanceDue: boolean;
  hoursUntilMaintenance: number;
  registeredAt: string;
}

export interface Mission {
  id: string;
  name: string;
  type: MissionType;
  droneId: string;
  pilotName: string;
  siteLocation: string;
  plannedStart: string;
  plannedEnd: string;
  status: MissionStatus;
  actualStart: string | null;
  actualEnd: string | null;
  flightHoursLogged: number | null;
  abortReason: string | null;
  createdAt: string;
}

export interface MaintenanceLog {
  id: string;
  droneId: string;
  type: MaintenanceType;
  technicianName: string;
  notes: string | null;
  performedAt: string;
  flightHoursAtMaintenance: number;
}

export interface DroneDetail extends Drone {
  missions: Mission[];
  maintenanceLogs: MaintenanceLog[];
}

export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface FleetHealth {
  total: number;
  byStatus: Record<DroneStatus, number>;
  averageFlightHours: number;
  missionsNext24h: number;
  overdueMaintenance: Array<{
    id: string;
    serialNumber: string;
    model: string;
    status: string;
    totalFlightHours: number;
    nextMaintenanceDueAt: string;
  }>;
}

export interface ApiError {
  statusCode: number;
  code: string;
  message: string | string[];
}
