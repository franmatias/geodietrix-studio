import { createRouter, createWebHashHistory, type RouteRecordRaw } from 'vue-router'
import EditorView from './views/EditorView.vue'
import HomeView from './views/HomeView.vue'

export const routes: RouteRecordRaw[] = [
  { path: '/', name: 'home', component: HomeView },
  { path: '/ejercicios', name: 'exercises', component: HomeView },
  { path: '/editor/:id?', name: 'editor', component: EditorView },
  { path: '/ejercicio/:id/paso/:step(\\d+)?', component: EditorView },
  { path: '/ejercicio/:id', component: EditorView },
]
export const router = createRouter({
  history: createWebHashHistory(), routes,
  scrollBehavior: () => ({ top: 0 }),
})
