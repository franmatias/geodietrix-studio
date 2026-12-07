import { computed, onScopeDispose, shallowRef, watch, type ComputedRef } from 'vue'
import { spatialProjectionBatch, technicalProjectionBatch, type DepthTransform } from './technical-scene'
import type { TechnicalDrawing } from './technical-tools'

type Request = { ids: string[]; drawings: TechnicalDrawing[]; profile?: boolean; transform?: DepthTransform; work: number }
type Batch = ReturnType<typeof technicalProjectionBatch>

export function useTechnicalProjections(source: ComputedRef<Request>) {
  const result = shallowRef(new Map<string, Batch[number]>())
  const published = shallowRef<Request>()
  const ready = computed(() => published.value === source.value)
  let worker: Worker | undefined
  let disabled = false
  let latest: Request | undefined
  let working: Request | undefined
  const publish = (next: Request, projections: Batch) => {
    result.value = new Map(next.ids.map((id, index) => [id, projections[index]]))
    published.value = next
  }
  const synchronous = (next: Request) => next.transform
    ? spatialProjectionBatch(next.drawings, next.transform) : technicalProjectionBatch(next.drawings, !!next.profile)
  function run() {
    if (!latest || working) return
    const next = latest
    latest = undefined
    if (next.work < 400 || disabled || typeof Worker === 'undefined') {
      publish(next, synchronous(next))
      return
    }
    try {
      if (!worker) {
        worker = new Worker(new URL('./technical.worker.ts', import.meta.url), { type: 'module' })
        worker.onmessage = (event: MessageEvent<{ result: Batch }>) => {
          if (working && !latest) publish(working, event.data.result)
          working = undefined
          run()
        }
        worker.onerror = () => {
          worker?.terminate()
          worker = undefined
          disabled = true
          latest ??= working
          working = undefined
          run()
        }
      }
      working = next
      worker.postMessage({ drawings: JSON.parse(JSON.stringify(next.drawings)), profile: next.profile, transform: next.transform })
    } catch {
      disabled = true
      working = undefined
      worker?.terminate()
      worker = undefined
      publish(next, synchronous(next))
    }
  }
  watch(source, next => { latest = next; run() }, { immediate: true })
  onScopeDispose(() => worker?.terminate())
  return { projections: result, ready }
}
