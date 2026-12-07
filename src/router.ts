import { createRouter, createWebHashHistory, type RouteRecordRaw } from 'vue-router'
import HomeView from './views/HomeView.vue'

const EditorView = () => import('./views/EditorView.vue')

export const routes: RouteRecordRaw[] = [
  { path: '/', name: 'home', component: HomeView },
  { path: '/ejercicios', name: 'exercises', component: HomeView },
  { path: '/ayuda/:leccion?', name: 'help', component: () => import('./views/HelpView.vue') },
  { path: '/ayuda/taller', name: 'drafting-lab', component: () => import('./views/DraftingLabView.vue') },
  { path: '/privacidad', name: 'privacy', component: () => import('./views/PrivacyView.vue') },
  { path: '/glosario/:term?', name: 'glossary', component: () => import('./views/GlossaryView.vue') },
  { path: '/compartido', name: 'shared-exercise', component: () => import('./views/SharedExerciseView.vue') },
  { path: '/editor/:id?', name: 'editor', component: EditorView },
  { path: '/piezas/:id?', name: 'pieces', component: () => import('./views/SolidStudioView.vue') },
  { path: '/ejercicio/:id/paso/:step(\\d+)?', component: EditorView },
  { path: '/ejercicio/:id', component: EditorView },
]
export const router = createRouter({
  history: createWebHashHistory(), routes,
  scrollBehavior: () => ({ top: 0 }),
})
