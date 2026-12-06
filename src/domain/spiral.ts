import { z } from 'zod'
import type { Coordinates } from './project'

const frame = {
  origin: z.tuple([z.number(), z.number()]),
  turns: z.number().positive().max(4),
}

export const SpiralSchema = z.discriminatedUnion('kind', [
  z.object({ ...frame, kind: z.literal('archimedean'), pitch: z.number().positive() }),
  z.object({ ...frame, kind: z.literal('golden'), initialRadius: z.number().positive() }),
])

type Spiral = z.infer<typeof SpiralSchema>
const goldenRatio = (1 + Math.sqrt(5)) / 2

export function sampleSpiral(curve: Spiral): Coordinates[] {
  const intervals = Math.ceil(curve.turns * 192)
  return Array.from({ length: intervals + 1 }, (_, index) => {
    const turns = curve.turns * index / intervals
    const angle = turns * 2 * Math.PI
    const radius = curve.kind === 'archimedean' ? curve.pitch * turns : curve.initialRadius * goldenRatio ** (4 * turns)
    return [curve.origin[0] + radius * Math.cos(angle), curve.origin[1] + radius * Math.sin(angle)]
  })
}
