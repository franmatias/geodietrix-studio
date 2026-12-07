import { localizeText, type Exercise } from './exercise'
import { drawingSvg } from './drawing-export'
import { downloadBlob } from './download'
import { exercisePrintProject, projectSheet, orthographicSheets } from './printable-drawing'

export async function drawCollection(title: string, exercises: Exercise[], locale = 'es') {
  if (!exercises.length) return
  const { newA4Pdf } = await import('./vector-pdf')
  const pdf = newA4Pdf(title)
  const text = (value: Record<string, string>) => localizeText(value, locale)
  for (const [index, exercise] of exercises.entries()) {
    if (index) pdf.addPage()
    pdf.setFontSize(15)
    const heading: string[] = pdf.splitTextToSize(`${index + 1}. ${text(exercise.meta.title)}`, 182)
    pdf.text(heading, 14, 17)
    const data = exercise.statement.data?.map(item => `${text(item.label)}: ${item.value}${item.unit === 'mm' ? ' mm' : item.unit === 'deg' ? '°' : ''}`)
    pdf.setFontSize(10)
    const statement: string[] = pdf.splitTextToSize([text(exercise.statement.text), ...data ?? []].join('\n'), 182)
    let cursor = 17 + 6 * heading.length
    for (const line of statement) {
      if (cursor > 270) { pdf.addPage(); cursor = 17 }
      if (line) pdf.text(line, 14, cursor)
      cursor += 4.5
    }
    if (cursor > 133) {
      pdf.addPage()
      pdf.setFontSize(12)
      pdf.text(heading, 14, 17)
      cursor = 20 + 6 * heading.length
      pdf.setFontSize(10)
    }
    const views = exercise.statement.views
    if (views) {
      let x = 14
      for (const drawing of orthographicSheets(views)) {
        const { bounds } = drawing
        const scale = Math.min(48 / (bounds.maxX - bounds.minX), 28 / (bounds.maxY - bounds.minY))
        const { svg, width, height } = drawingSvg(drawing, scale)
        if (drawing.title) pdf.text(drawing.title, x + 3, cursor + 4)
        await pdf.svg(svg, { x, y: cursor + 6, width, height })
        x += 60
      }
      cursor += 46
    } else {
      const { project, bounds, profile } = exercisePrintProject(exercise, false)
      const scale = Math.min(155 / (bounds.maxX - bounds.minX), 45 / (bounds.maxY - bounds.minY))
      const { svg, width, height } = drawingSvg(projectSheet(project, bounds, profile, 1 / scale), scale)
      await pdf.svg(svg, { x: 14, y: cursor + 3, width, height })
      cursor += height + 6
    }
    pdf.setDrawColor('#7e8987')
    pdf.setLineWidth(.3)
    pdf.rect(14, cursor, 182, 282 - cursor)
    pdf.text('Espacio de trabajo', 17, cursor + 6)
  }
  downloadBlob(pdf.output('blob'), 'coleccion-geodietrix.pdf')
}
