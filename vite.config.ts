import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vitest/config'
import { offlineApp } from './build/offline'
import { exerciseAssets } from './build/exercise-assets'

export default defineConfig({
  base: process.env.GITHUB_ACTIONS ? '/geodietrix-studio/' : '/',
  plugins: [vue(), exerciseAssets(), offlineApp()],
  test: {
    environment: 'node',
    include: ['src/**/*.spec.ts'],
  },
})
