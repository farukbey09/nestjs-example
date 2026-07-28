import { createRouter, createWebHistory } from 'vue-router';
import Dashboard from './pages/Dashboard.vue';
import Drones from './pages/Drones.vue';
import DroneDetail from './pages/DroneDetail.vue';
import Missions from './pages/Missions.vue';

export const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', name: 'dashboard', component: Dashboard },
    { path: '/drones', name: 'drones', component: Drones },
    { path: '/drones/:id', name: 'drone-detail', component: DroneDetail, props: true },
    { path: '/missions', name: 'missions', component: Missions },
  ],
});
