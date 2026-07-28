<script setup lang="ts">
import { RouterLink, RouterView } from 'vue-router';
</script>

<template>
  <nav>
    <span class="brand">🛰️ SkyOps Mission Control</span>
    <RouterLink to="/" active-class="active" data-testid="nav-dashboard">Dashboard</RouterLink>
    <RouterLink to="/drones" active-class="active" data-testid="nav-drones">Drones</RouterLink>
    <RouterLink to="/missions" active-class="active" data-testid="nav-missions">Missions</RouterLink>
  </nav>
  <main class="container">
    <RouterView />
  </main>
</template>
