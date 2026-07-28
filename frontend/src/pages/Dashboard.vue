<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { RouterLink } from 'vue-router';
import { api } from '../api/client';
import type { Drone, FleetHealth, Mission } from '../api/types';
import StatusBadge from '../components/StatusBadge.vue';
import { formatDate } from '../format';

const health = ref<FleetHealth | null>(null);
const upcoming = ref<Mission[]>([]);
const recent = ref<Mission[]>([]);
const dueSoon = ref<Drone[]>([]);
const error = ref('');
const loading = ref(true);

const SEVEN_DAYS = 7 * 24 * 60 * 60 * 1000;

async function load() {
  loading.value = true;
  error.value = '';
  try {
    const [h, overview, drones] = await Promise.all([
      api.fleetHealth(),
      api.missionsOverview(),
      api.listDrones({ limit: 100 }),
    ]);
    health.value = h;
    upcoming.value = overview.upcoming;
    recent.value = overview.recent;
    const cutoff = Date.now() + SEVEN_DAYS;
    dueSoon.value = drones.items
      .filter((d) => d.status !== 'RETIRED' && new Date(d.nextMaintenanceDueAt).getTime() <= cutoff)
      .sort((a, b) => +new Date(a.nextMaintenanceDueAt) - +new Date(b.nextMaintenanceDueAt));
  } catch (e) {
    error.value = (e as Error).message;
  } finally {
    loading.value = false;
  }
}

onMounted(load);
</script>

<template>
  <h1>Fleet Dashboard</h1>
  <p v-if="error" class="error">{{ error }}</p>
  <p v-if="loading" class="muted">Loading…</p>

  <div v-if="health" class="grid cards" data-testid="fleet-overview">
    <div class="card"><h3>Total drones</h3><div class="value" data-testid="stat-total">{{ health.total }}</div></div>
    <div class="card"><h3>Available</h3><div class="value">{{ health.byStatus.AVAILABLE }}</div></div>
    <div class="card"><h3>In mission</h3><div class="value">{{ health.byStatus.IN_MISSION }}</div></div>
    <div class="card"><h3>Maintenance</h3><div class="value">{{ health.byStatus.MAINTENANCE }}</div></div>
    <div class="card"><h3>Retired</h3><div class="value">{{ health.byStatus.RETIRED }}</div></div>
    <div class="card"><h3>Avg flight hrs</h3><div class="value">{{ health.averageFlightHours }}</div></div>
    <div class="card"><h3>Missions next 24h</h3><div class="value">{{ health.missionsNext24h }}</div></div>
  </div>

  <h2>Maintenance Alerts (due within 7 days)</h2>
  <table data-testid="maintenance-alerts">
    <thead>
      <tr><th>Serial</th><th>Status</th><th>Next due</th><th>Hours left</th></tr>
    </thead>
    <tbody>
      <tr v-for="d in dueSoon" :key="d.id">
        <td><RouterLink :to="`/drones/${d.id}`">{{ d.serialNumber }}</RouterLink></td>
        <td><StatusBadge :status="d.status" /></td>
        <td :class="{ overdue: d.maintenanceDue }">
          {{ formatDate(d.nextMaintenanceDueAt) }}<span v-if="d.maintenanceDue"> · OVERDUE</span>
        </td>
        <td :class="{ overdue: d.hoursUntilMaintenance <= 0 }">{{ d.hoursUntilMaintenance }}</td>
      </tr>
      <tr v-if="!dueSoon.length"><td colspan="4" class="muted">No maintenance due within 7 days.</td></tr>
    </tbody>
  </table>

  <div class="grid" style="grid-template-columns: 1fr 1fr; gap: 1.5rem">
    <div>
      <h2>Upcoming Missions</h2>
      <table data-testid="upcoming-missions">
        <thead><tr><th>Mission</th><th>Start</th><th>Status</th></tr></thead>
        <tbody>
          <tr v-for="m in upcoming" :key="m.id">
            <td>{{ m.name }}</td><td>{{ formatDate(m.plannedStart) }}</td>
            <td><StatusBadge :status="m.status" /></td>
          </tr>
          <tr v-if="!upcoming.length"><td colspan="3" class="muted">No upcoming missions.</td></tr>
        </tbody>
      </table>
    </div>
    <div>
      <h2>Recent Missions</h2>
      <table data-testid="recent-missions">
        <thead><tr><th>Mission</th><th>Start</th><th>Status</th></tr></thead>
        <tbody>
          <tr v-for="m in recent" :key="m.id">
            <td>{{ m.name }}</td><td>{{ formatDate(m.plannedStart) }}</td>
            <td><StatusBadge :status="m.status" /></td>
          </tr>
          <tr v-if="!recent.length"><td colspan="3" class="muted">No recent missions.</td></tr>
        </tbody>
      </table>
    </div>
  </div>
</template>
