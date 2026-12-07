import { spatialProjectionBatch, technicalProjectionBatch, type DepthTransform } from './technical-scene'
import type { TechnicalDrawing } from './technical-tools'

self.addEventListener('message', (event: MessageEvent<{ drawings: TechnicalDrawing[]; profile?: boolean; transform?: DepthTransform }>) => {
  const start = performance.now()
  const { drawings, profile, transform } = event.data
  const result = transform ? spatialProjectionBatch(drawings, transform) : technicalProjectionBatch(drawings, !!profile)
  self.postMessage({ result, computeMs: performance.now() - start })
})
