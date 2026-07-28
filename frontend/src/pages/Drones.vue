<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { RouterLink } from 'vue-router';
import { api } from '../api/client';
import type { Drone, DroneModel, DroneStatus, Paginated } from '../api/types';
import StatusBadge from '../components/StatusBadge.vue';
import { formatDate } from '../format';

const MODELS: DroneModel[] = ['PHANTOM_4', 'MATRICE_300', 'MAVIC_3_ENTERPRISE'];
const STATUSES: DroneStatus[] = ['AVAILABLE', 'IN_MISSION', 'MAINTENANCE', 'RETIRED'];

const data = ref<Paginated<Drone> | null>(null);
const page = ref(1);
const statusFilter = ref<DroneStatus | ''>('');
const error = ref('');

const form = ref<{ serialNumber: string; model: DroneModel }>({
  serialNumber: '',
  model: 'PHANTOM_4',
});
const formError = ref('');

async function load() {
  error.value = '';
  try {
    data.value = await api.listDrones({
      page: page.value,
      limit: 10,
      status: statusFilter.value || undefined,
    });
  } catch (e) {
    error.value = (e as Error).message;
  }
}

async function create() {
  formError.value = '';
  try {
    await api.createDrone({ serialNumber: form.value.serialNumber, model: form.value.model });
    form.value.serialNumber = '';
    page.value = 1;
    await load();
  } catch (e) {
    formError.value = (e as Error).message;
  }
}

function changePage(delta: number) {
  page.value = Math.max(1, page.value + delta);
  void load();
}

onMounted(load);
</script>

<template>
  <h1>Drone Registry</h1>
  <p v-if="error" class="error">{{ error }}</p>

  <div class="toolbar">
    <label>
      Filter by status
      <select v-model="statusFilter" data-testid="drone-status-filter" @change="page = 1; load()">
        <option value="">All</option>
        <option v-for="s in STATUSES" :key="s" :value="s">{{ s }}</option>
      </select>
    </label>
  </div>

  <form class="stacked" data-testid="create-drone-form" @submit.prevent="create">
    <div class="row">
      <label>
        Serial number
        <input v-model="form.serialNumber" placeholder="SKY-XXXX-XXXX" data-testid="drone-serial-input" />
      </label>
      <label>
        Model
        <select v-model="form.model" data-testid="drone-model-select">
          <option v-for="m in MODELS" :key="m" :value="m">{{ m }}</option>
        </select>
      </label>
      <button class="primary" type="submit" data-testid="create-drone-submit">Register drone</button>
    </div>
    <p v-if="formError" class="error" data-testid="create-drone-error">{{ formError }}</p>
  </form>

  <table data-testid="drones-table">
    <thead>
      <tr><th>Serial</th><th>Model</th><th>Status</th><th>Flight hrs</th><th>Next maintenance</th></tr>
    </thead>
    <tbody>
      <tr v-for="d in data?.items ?? []" :key="d.id">
        <td><RouterLink :to="`/drones/${d.id}`" data-testid="drone-link">{{ d.serialNumber }}</RouterLink></td>
        <td>{{ d.model }}</td>
        <td><StatusBadge :status="d.status" /></td>
        <td>{{ d.totalFlightHours }}</td>
        <td :class="{ overdue: d.maintenanceDue }">{{ formatDate(d.nextMaintenanceDueAt) }}</td>
      </tr>
    </tbody>
  </table>

  <div class="toolbar" v-if="data">
    <span class="muted">Page {{ data.page }} / {{ data.totalPages }} · {{ data.total }} drones</span>
    <div class="row">
      <button :disabled="page <= 1" @click="changePage(-1)">Prev</button>
      <button :disabled="page >= data.totalPages" @click="changePage(1)">Next</button>
    </div>
  </div>
</template>
