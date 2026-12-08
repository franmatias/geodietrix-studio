import { computed, effectScope, onMounted, onUnmounted, ref, watch } from 'vue'

export function usePreference<T extends string | number>(key: string, fallback: T, isValid: (value: unknown) => value is T) {
  const storageKey = `geodietrix-studio:preference:${key}`
  const preference = ref<T>(fallback)
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(storageKey) ?? 'null')
    if (isValid(stored)) preference.value = stored
  } catch { /* Use the default when preferences are unavailable. */ }
  watch(preference, (value) => {
    try { localStorage.setItem(storageKey, JSON.stringify(value)) } catch { /* The preference still applies in this tab. */ }
  })
  return preference
}

const choice = <T extends string>(key: string, fallback: T, values: readonly T[]) =>
  usePreference(key, fallback, (value): value is T => values.includes(value as T))
export const navigationDefaults = { mapWidth:145,lensWidth:145,mapX:100,mapY:12,lensX:100,lensY:65 }
export const labelFonts = [
  { id: 'technical', label: 'Técnica (Arial)', family: 'Arial, sans-serif' },
  { id: 'humanist', label: 'Segoe UI', family: '"Segoe UI", "Helvetica Neue", sans-serif' },
  { id: 'serif', label: 'Georgia', family: 'Georgia, serif' },
  { id: 'mono', label: 'Consolas', family: 'Consolas, "Courier New", monospace' },
] as const
const numeric = (key:string,fallback:number,min:number,max:number) =>
  usePreference(key,fallback,(v):v is number=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max)
const settingsScope = effectScope(true)
const createSettings = () => ({
  language: choice('language', 'es', ['es', 'en', 'ca', 'gl', 'eu']),
  density: choice('density', 'normal', ['normal', 'large']),
  labelFont: choice('label-font', 'technical', labelFonts.map(font=>font.id)),
  contrast: choice('contrast', 'system', ['system', 'high']),
  backupReminder: numeric('backup-reminder-days', 0, 0, 90),
  lastBackup: numeric('last-backup', 0, 0, Number.MAX_SAFE_INTEGER),
  motion: choice('motion', 'system', ['system', 'reduced', 'full']),
  units: choice('units', 'mm', ['mm', 'cm', 'in']),
  keyboard: choice('keyboard', 'on', ['on', 'off']),
  grid: choice('default-grid', 'exercise', ['exercise', 'on', 'off']),
  axes: choice('default-axes', 'exercise', ['exercise', 'none', 'x', 'y', 'positive', 'full']),
  snap: choice('default-snap', 'exercise', ['exercise', 'on', 'off']),
  layers: choice('default-layers', 'collapsed', ['collapsed', 'expanded']),
  mapVisible:choice('map-visible','off',['on','off']),
  lensVisible:choice('lens-visible','off',['on','off']),
  mapWidth:numeric('map-width',navigationDefaults.mapWidth,80,360),
  lensWidth:numeric('lens-width',navigationDefaults.lensWidth,80,360),
  mapX:numeric('map-x',navigationDefaults.mapX,0,100), mapY:numeric('map-y',navigationDefaults.mapY,0,100),
  lensX:numeric('lens-x',navigationDefaults.lensX,0,100), lensY:numeric('lens-y',navigationDefaults.lensY,0,100),
})
let settings: ReturnType<typeof createSettings> | undefined
export function useStudioSettings() {
  return settings ??= settingsScope.run(createSettings)!
}

export function useReducedMotion() {
  const { motion } = useStudioSettings()
  const query = window.matchMedia('(prefers-reduced-motion: reduce)')
  const system = ref(query.matches)
  const update = (event: MediaQueryListEvent) => { system.value = event.matches }
  onMounted(() => query.addEventListener?.('change', update))
  onUnmounted(() => query.removeEventListener?.('change', update))
  return computed(() => motion.value === 'reduced' || (motion.value === 'system' && system.value))
}

export function displayLength(mm: number, unit: 'mm' | 'cm' | 'in') {
  return mm / (unit === 'cm' ? 10 : unit === 'in' ? 25.4 : 1)
}
