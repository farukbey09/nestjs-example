<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { api } from '../api/client';
import type { DroneDetail, MaintenanceType } from '../api/types';
import StatusBadge from '../components/StatusBadge.vue';
import { formatDate } from '../format';

const props = defineProps<{ id: string }>();

const MAINTENANCE_TYPES: MaintenanceType[] = [
  'ROUTINE_CHECK',
  'BATTERY_REPLACEMENT',
  'MOTOR_REPAIR',
  'FIRMWARE_UPDATE',
  'FULL_OVERHAUL',
];

const drone = ref<DroneDetail | null>(null);
const error = ref('');
const actionError = ref('');

const maint = ref<{ type: MaintenanceType; technicianName: string; notes: string; flightHoursAtMaintenance: number }>({
  type: 'ROUTINE_CHECK',
  technicianName: '',
  notes: '',
  flightHoursAtMaintenance: 0,
});

async function load() {
  error.value = '';
  try {
    drone.value = await api.getDrone(props.id);
    maint.value.flightHoursAtMaintenance = drone.value.totalFlightHours;
  } catch (e) {
    error.value = (e as Error).message;
  }
}

async function retire() {
  actionError.value = '';
  try {
    await api.retireDrone(props.id);
    await load();
  } catch (e) {
    actionError.value = (e as Error).message;
  }
}

async function recordMaintenance() {
  actionError.value = '';
  try {
    await api.recordMaintenance(props.id, {
      type: maint.value.type,
      technicianName: maint.value.technicianName,
      notes: maint.value.notes || undefined,
      flightHoursAtMaintenance: Number(maint.value.flightHoursAtMaintenance),
    });
    await load();
  } catch (e) {
    actionError.value = (e as Error).message;
  }
}

onMounted(load);
</script>

<template>
  <p v-if="error" class="error">{{ error }}</p>
  <template v-if="drone">
    <h1 data-testid="drone-detail-serial">{{ drone.serialNumber }} <StatusBadge :status="drone.status" /></h1>

    <div class="grid cards">
      <div class="card"><h3>Model</h3><div class="value" style="font-size:1.1rem">{{ drone.model }}</div></div>
      <div class="card"><h3>Total flight hrs</h3><div class="value" data-testid="detail-flight-hours">{{ drone.totalFlightHours }}</div></div>
      <div class="card"><h3>Hours until maintenance</h3><div class="value" :class="{ overdue: drone.hoursUntilMaintenance <= 0 }">{{ drone.hoursUntilMaintenance }}</div></div>
      <div class="card"><h3>Next maintenance</h3><div class="value" style="font-size:1rem" :class="{ overdue: drone.maintenanceDue }">{{ formatDate(drone.nextMaintenanceDueAt) }}</div></div>
    </div>

    <p v-if="actionError" class="error" data-testid="action-error">{{ actionError }}</p>
    <div class="toolbar">
      <button
        data-testid="retire-button"
        :disabled="drone.status === 'RETIRED'"
        @click="retire"
      >Retire drone</button>
    </div>

    <h2>Record Maintenance</h2>
    <form class="stacked" data-testid="maintenance-form" @submit.prevent="recordMaintenance">
      <label>Type
        <select v-model="maint.type"><option v-for="t in MAINTENANCE_TYPES" :key="t" :value="t">{{ t }}</option></select>
      </label>
      <label>Technician
        <input v-model="maint.technicianName" data-testid="maintenance-technician" />
      </label>
      <label>Flight hours at maintenance
        <input v-model.number="maint.flightHoursAtMaintenance" type="number" step="0.01" />
      </label>
      <label>Notes (optional)<input v-model="maint.notes" /></label>
      <button class="primary" type="submit" data-testid="maintenance-submit">Log maintenance</button>
    </form>

    <h2>Mission History</h2>
    <table data-testid="mission-history">
      <thead><tr><th>Mission</th><th>Type</th><th>Planned</th><th>Status</th><th>Hrs</th></tr></thead>
      <tbody>
        <tr v-for="m in drone.missions" :key="m.id">
          <td>{{ m.name }}</td><td>{{ m.type.replace(/_/g, ' ') }}</td>
          <td>{{ formatDate(m.plannedStart) }}</td>
          <td><StatusBadge :status="m.status" /></td>
          <td>{{ m.flightHoursLogged ?? '—' }}</td>
        </tr>
        <tr v-if="!drone.missions.length"><td colspan="5" class="muted">No missions.</td></tr>
      </tbody>
    </table>

    <h2>Maintenance History</h2>
    <table data-testid="maintenance-history">
      <thead><tr><th>Type</th><th>Technician</th><th>Performed</th><th>Hrs</th><th>Notes</th></tr></thead>
      <tbody>
        <tr v-for="l in drone.maintenanceLogs" :key="l.id">
          <td>{{ l.type.replace(/_/g, ' ') }}</td><td>{{ l.technicianName }}</td>
          <td>{{ formatDate(l.performedAt) }}</td><td>{{ l.flightHoursAtMaintenance }}</td>
          <td class="muted">{{ l.notes ?? '—' }}</td>
        </tr>
        <tr v-if="!drone.maintenanceLogs.length"><td colspan="5" class="muted">No maintenance logs.</td></tr>
      </tbody>
    </table>
  </template>
</template>
