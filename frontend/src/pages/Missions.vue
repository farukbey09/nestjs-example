<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { api } from '../api/client';
import type { Drone, Mission, MissionStatus, MissionType, Paginated } from '../api/types';
import StatusBadge from '../components/StatusBadge.vue';
import { formatDate } from '../format';

const MISSION_TYPES: MissionType[] = [
  'WIND_TURBINE_INSPECTION',
  'SOLAR_PANEL_SURVEY',
  'POWER_LINE_PATROL',
];
const STATUSES: MissionStatus[] = ['PLANNED', 'PRE_FLIGHT_CHECK', 'IN_PROGRESS', 'COMPLETED', 'ABORTED'];

const data = ref<Paginated<Mission> | null>(null);
const drones = ref<Drone[]>([]);
const page = ref(1);
const filters = ref<{ status: MissionStatus | ''; droneId: string; from: string; to: string }>({
  status: '',
  droneId: '',
  from: '',
  to: '',
});
const error = ref('');
const actionError = ref('');

const availableDrones = computed(() => drones.value.filter((d) => d.status === 'AVAILABLE'));

const form = ref({
  name: '',
  type: 'WIND_TURBINE_INSPECTION' as MissionType,
  droneId: '',
  pilotName: '',
  siteLocation: '',
  plannedStart: '',
  plannedEnd: '',
});
const formError = ref('');

// Next legal transitions, mirroring the backend state machine.
const NEXT_ACTIONS: Record<MissionStatus, Array<{ label: string; action: 'pre-flight-check' | 'start' | 'complete' | 'abort' }>> = {
  PLANNED: [{ label: 'Pre-flight', action: 'pre-flight-check' }, { label: 'Abort', action: 'abort' }],
  PRE_FLIGHT_CHECK: [{ label: 'Start', action: 'start' }, { label: 'Abort', action: 'abort' }],
  IN_PROGRESS: [{ label: 'Complete', action: 'complete' }, { label: 'Abort', action: 'abort' }],
  COMPLETED: [],
  ABORTED: [],
};

async function load() {
  error.value = '';
  try {
    data.value = await api.listMissions({
      page: page.value,
      limit: 10,
      status: filters.value.status || undefined,
      droneId: filters.value.droneId || undefined,
      from: filters.value.from ? new Date(filters.value.from).toISOString() : undefined,
      to: filters.value.to ? new Date(filters.value.to).toISOString() : undefined,
    });
  } catch (e) {
    error.value = (e as Error).message;
  }
}

async function loadDrones() {
  drones.value = (await api.listDrones({ limit: 100 })).items;
}

async function schedule() {
  formError.value = '';
  try {
    await api.scheduleMission({
      name: form.value.name,
      type: form.value.type,
      droneId: form.value.droneId,
      pilotName: form.value.pilotName,
      siteLocation: form.value.siteLocation,
      plannedStart: new Date(form.value.plannedStart).toISOString(),
      plannedEnd: new Date(form.value.plannedEnd).toISOString(),
    });
    form.value.name = '';
    page.value = 1;
    await load();
  } catch (e) {
    formError.value = (e as Error).message;
  }
}

async function transition(m: Mission, action: 'pre-flight-check' | 'start' | 'complete' | 'abort') {
  actionError.value = '';
  try {
    let body: Record<string, unknown> | undefined;
    if (action === 'complete') {
      const hours = prompt('Flight hours to log?', '2');
      if (hours === null) return;
      body = { flightHours: Number(hours) };
    } else if (action === 'abort') {
      const reason = prompt('Abort reason?');
      if (!reason) return;
      body = { reason };
    }
    await api.missionTransition(m.id, action, body);
    await Promise.all([load(), loadDrones()]);
  } catch (e) {
    actionError.value = (e as Error).message;
  }
}

function changePage(delta: number) {
  page.value = Math.max(1, page.value + delta);
  void load();
}

onMounted(async () => {
  await Promise.all([load(), loadDrones()]);
});
</script>

<template>
  <h1>Missions</h1>
  <p v-if="error" class="error">{{ error }}</p>
  <p v-if="actionError" class="error" data-testid="mission-action-error">{{ actionError }}</p>

  <h2>Schedule a Mission</h2>
  <form class="stacked" data-testid="schedule-form" @submit.prevent="schedule">
    <label>Name<input v-model="form.name" data-testid="mission-name" /></label>
    <label>Type
      <select v-model="form.type"><option v-for="t in MISSION_TYPES" :key="t" :value="t">{{ t }}</option></select>
    </label>
    <label>Drone (AVAILABLE only)
      <select v-model="form.droneId" data-testid="mission-drone">
        <option value="" disabled>Select a drone</option>
        <option v-for="d in availableDrones" :key="d.id" :value="d.id">{{ d.serialNumber }}</option>
      </select>
    </label>
    <label>Pilot<input v-model="form.pilotName" data-testid="mission-pilot" /></label>
    <label>Site location<input v-model="form.siteLocation" data-testid="mission-site" /></label>
    <label>Planned start<input v-model="form.plannedStart" type="datetime-local" data-testid="mission-start" /></label>
    <label>Planned end<input v-model="form.plannedEnd" type="datetime-local" data-testid="mission-end" /></label>
    <button class="primary" type="submit" data-testid="schedule-submit">Schedule</button>
    <p v-if="formError" class="error" data-testid="schedule-error">{{ formError }}</p>
  </form>

  <div class="toolbar">
    <div class="row">
      <label>Status
        <select v-model="filters.status" data-testid="mission-status-filter" @change="page = 1; load()">
          <option value="">All</option>
          <option v-for="s in STATUSES" :key="s" :value="s">{{ s }}</option>
        </select>
      </label>
      <label>Drone
        <select v-model="filters.droneId" @change="page = 1; load()">
          <option value="">All</option>
          <option v-for="d in drones" :key="d.id" :value="d.id">{{ d.serialNumber }}</option>
        </select>
      </label>
      <label>From<input v-model="filters.from" type="date" @change="page = 1; load()" /></label>
      <label>To<input v-model="filters.to" type="date" @change="page = 1; load()" /></label>
    </div>
  </div>

  <table data-testid="missions-table">
    <thead>
      <tr><th>Name</th><th>Type</th><th>Planned start</th><th>Status</th><th>Actions</th></tr>
    </thead>
    <tbody>
      <tr v-for="m in data?.items ?? []" :key="m.id">
        <td>{{ m.name }}</td>
        <td>{{ m.type.replace(/_/g, ' ') }}</td>
        <td>{{ formatDate(m.plannedStart) }}</td>
        <td><StatusBadge :status="m.status" /></td>
        <td>
          <div class="row">
            <button
              v-for="a in NEXT_ACTIONS[m.status]"
              :key="a.action"
              :data-testid="`mission-action-${a.action}`"
              @click="transition(m, a.action)"
            >{{ a.label }}</button>
            <span v-if="!NEXT_ACTIONS[m.status].length" class="muted">—</span>
          </div>
        </td>
      </tr>
    </tbody>
  </table>

  <div class="toolbar" v-if="data">
    <span class="muted">Page {{ data.page }} / {{ data.totalPages }} · {{ data.total }} missions</span>
    <div class="row">
      <button :disabled="page <= 1" @click="changePage(-1)">Prev</button>
      <button :disabled="page >= data.totalPages" @click="changePage(1)">Next</button>
    </div>
  </div>
</template>
