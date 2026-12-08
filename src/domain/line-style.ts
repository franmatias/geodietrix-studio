import { z } from 'zod'

export const ToneSchema = z.enum(['data', 'aux', 'solution', 'result', 'neutral'])
export const LineStyleSchema = z.object({
  tone: ToneSchema.optional(),
  weight: z.enum(['thin', 'thick']).optional(),
  dash: z.enum(['solid', 'dashed', 'dash-dot']).optional(),
  opacity: z.number().min(0).max(1).optional(),
  fill: z.boolean().optional(),
  color: z.string().regex(/^#[0-9a-f]{6}$/i).optional(),
  fillColor: z.string().regex(/^#[0-9a-f]{6}$/i).optional(),
  hatch: z.object({ angle: z.number(), spacing: z.number().min(.5).max(100) }).optional(),
  widthProfile: z.object({startWidth:z.number().min(0).max(100),endWidth:z.number().min(0).max(100)}).optional(),
  widthMm: z.number().min(0.1).max(2).optional(),
}).passthrough()

export type LineStyle = z.infer<typeof LineStyleSchema>
export type DrawingRole = Exclude<z.infer<typeof ToneSchema>, 'neutral' | 'data'>

export const linePresets = [
  { id: 'data', label: 'Dato', role: 'solution', style: { tone: 'data', weight: 'thin', dash: 'solid' } },
  { id: 'aux', label: 'Auxiliar', role: 'aux', style: { tone: 'aux', weight: 'thin', dash: 'dashed' } },
  { id: 'axis', label: 'Eje', role: 'aux', style: { tone: 'aux', weight: 'thin', dash: 'dash-dot' } },
  { id: 'solution', label: 'Solución', role: 'solution', style: { tone: 'solution', weight: 'thin', dash: 'solid' } },
  { id: 'result', label: 'Solución final', role: 'result', style: { tone: 'result', weight: 'thick', dash: 'solid' } },
] as const satisfies readonly { id: string; label: string; role: DrawingRole; style: LineStyle }[]

export const paintDefaults = { role: 'result' } as { role: DrawingRole; style?: LineStyle }
export const toneColor = { data: '#556369', aux: '#557a9b', solution: '#21665b', result: '#16704d', neutral: '#60666e' }
export const styleWidth = (style?: LineStyle) => style?.widthMm ?? (style?.weight === 'thick' ? .5 : .25)
export const hatchIdFor = (prefix: string, id: string) => `${prefix}-hatch-${Array.from(id,char=>char.codePointAt(0)!.toString(16)).join('-')}`

export function strokePaint(style?: LineStyle, hatchId?: string) {
  if (!style) return undefined
  const width = Math.max(.85, styleWidth(style) * 96 / 25.4)
  const unit = Math.max(1, width * .85)
  const stroke = style.color ?? (style.tone ? `var(--line-tone-${style.tone})` : undefined)
  return {
    stroke,
    strokeWidth: style.weight || style.widthMm !== undefined ? `${width}px` : undefined,
    strokeDasharray: style.dash === 'dashed' ? `${6 * unit} ${4 * unit}`
      : style.dash === 'dash-dot' ? `${9 * unit} ${3 * unit} ${1 * unit} ${3 * unit}` : style.dash === 'solid' ? 'none' : undefined,
    fill: style.fill ? style.hatch && hatchId ? `url(#${hatchId})` : style.fillColor ?? stroke ?? 'currentColor' : undefined,
    fillOpacity: style.fill ? (style.hatch && hatchId ? 1 : style.fillColor ? .46 : .15) : undefined,
    opacity: style.opacity,
  }
}
