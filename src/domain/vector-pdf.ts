import { jsPDF } from 'jspdf'
import 'svg2pdf.js'
import { downloadBlob } from './download'

export async function saveDrawingPdf(svg: SVGSVGElement, width: number, height: number, filename: string) {
  const document = new jsPDF({
    unit: 'mm', format: [Math.max(20, width), Math.max(20, height)],
    orientation: width > height ? 'landscape' : 'portrait', compress: true,
  })
  await document.svg(svg, { x: 0, y: 0, width, height })
  downloadBlob(document.output('blob'), filename)
}

export function newA4Pdf(title: string) {
  const document = new jsPDF({ unit: 'mm', format: 'a4', compress: true })
  document.setProperties({ title, creator: 'GeoDietrix Studio' })
  return document
}
