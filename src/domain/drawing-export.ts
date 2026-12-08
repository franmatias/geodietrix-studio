import { downloadBlob } from './download'
import type { PrintDrawing } from './printable-drawing'

const svgNS = 'http://www.w3.org/2000/svg'
type Attribute = string | number
function element<K extends keyof SVGElementTagNameMap>(tag: K, attributes: Record<string, Attribute>) {
  const node = document.createElementNS(svgNS, tag)
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, String(value))
  return node
}

export function drawingSvg(drawing: PrintDrawing, scale = 1) {
  const { bounds: b } = drawing
  const margin = 4
  const width = (b.maxX - b.minX) * scale + 2 * margin
  const height = (b.maxY - b.minY) * scale + 2 * margin
  const svg = element('svg', { width: `${width}mm`, height: `${height}mm`, viewBox: `0 0 ${width} ${height}` })
  svg.append(element('rect', { width, height, fill: '#fff' }))
  const group = element('g', { transform: `translate(${margin} ${margin}) scale(${scale}) translate(${-b.minX} ${-b.minY})`,
    'stroke-linecap': 'round', 'stroke-linejoin': 'round' })
  svg.append(group)
  const defs = element('defs', {})
  svg.prepend(defs)
  for (const [index,stroke] of drawing.strokes.entries()) {
    const guide = stroke.tone === 'guide' || stroke.tone === 'axis'
    const color = stroke.color ?? (guide ? '#6a7275' : '#171a1b')
    const width = stroke.width ?? (guide ? .22 : stroke.tone === 'point' ? 0 : .44)
    const dash = stroke.dash ?? (stroke.tone === 'axis' ? '5 1 .8 1' : '')
    let fill=stroke.fill ?? (stroke.tone === 'point' ? color : 'none')
    if(stroke.hatch) {
      const {angle,spacing}=stroke.hatch
      const id=`export-hatch-${index}`
      const pattern=element('pattern',{id,patternUnits:'userSpaceOnUse',width:spacing,height:spacing,patternTransform:`rotate(${-angle})`})
      pattern.append(element('path',{d:`M0 ${spacing/2}H${spacing}`,stroke:stroke.fill??color,'stroke-width':Math.min(.3,spacing/3)}))
      defs.append(pattern)
      fill=`url(#${id})`
    }
    group.append(element('path', {
      d: stroke.path, stroke: color, 'stroke-width': width / scale, opacity: stroke.opacity ?? 1,
      fill, 'fill-rule': 'evenodd',
      'stroke-dasharray': dash ? dash.split(' ').map(value => Number(value) / scale).join(' ') : 'none',
    }))
  }
  for (const label of drawing.labels) {
    const [x, y] = label.at
    const text = element('text', { x, y, 'font-family': document.documentElement.style.getPropertyValue('--drawing-label-font') || 'sans-serif', 'font-size': 2.8 / scale,
      'text-anchor': label.side === 'middle' ? 'middle' : 'start',
      transform: label.rotate ? `rotate(${label.rotate} ${x} ${y})` : '',
      fill: '#171a1b', stroke: '#fff', 'stroke-width': .45 / scale, 'paint-order': 'stroke' })
    text.textContent = label.text
    group.append(text)
  }
  return { svg, width, height }
}

export const serializeSvg = (svg: SVGSVGElement) => new XMLSerializer().serializeToString(svg)

export async function svgToPng(svg: SVGSVGElement, width: number, height: number) {
  const source = URL.createObjectURL(new Blob([serializeSvg(svg)], { type: 'image/svg+xml;charset=utf-8' }))
  try {
    const image = new Image()
    image.src = source
    await image.decode()
    const bitmap = document.createElement('canvas')
    const density = Math.min(300 / 25.4, 8192 / Math.max(width, height))
    bitmap.width = Math.ceil(width * density)
    bitmap.height = Math.ceil(height * density)
    const context = bitmap.getContext('2d')
    if (!context) throw new Error('No se pudo preparar la imagen PNG.')
    context.drawImage(image, 0, 0, bitmap.width, bitmap.height)
    return await new Promise<Blob>((resolve, reject) => {
      bitmap.toBlob(blob => blob ? resolve(blob) : reject(new Error('No se pudo generar el PNG.')), 'image/png')
    })
  } finally { URL.revokeObjectURL(source) }
}

export function saveSvg(svg: SVGSVGElement, filename: string) {
  downloadBlob(new Blob([serializeSvg(svg)], { type: 'image/svg+xml;charset=utf-8' }), filename)
}
