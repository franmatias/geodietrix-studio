import { ref, watch } from 'vue'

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
