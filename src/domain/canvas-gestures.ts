import { zoomCamera, type Camera } from './viewport'
import type { Coordinates } from './project'

export function canvasGestures(camera: () => Camera, setCamera: (camera: Camera) => void, units: () => number,
  at: (x: number, y: number) => Coordinates) {
  const contacts = new Map<number, PointerEvent>()
  const activePens = new Set<number>()
  let canTap = false
  let lastPen = -Infinity
  const isPalm = (event: PointerEvent) => Math.max(event.width,event.height)>42
  const positions = () => {
    const [a,b] = contacts.values()
    if (!a) return null
    return b ? { x:(a.clientX+b.clientX)/2, y:(a.clientY+b.clientY)/2, spread:Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY) }
      : { x:a.clientX, y:a.clientY, spread:0 }
  }
  function endPen(event: PointerEvent) {
    if (event.pointerType === 'pen' && activePens.delete(event.pointerId)) lastPen = event.timeStamp
  }
  return {
    endPen,
    down(event: PointerEvent, element: SVGSVGElement) {
      if (event.pointerType === 'pen') {
        activePens.add(event.pointerId)
        lastPen = event.timeStamp
        canTap = false
        const interrupted = [...contacts.keys()]
        contacts.clear()
        for (const id of interrupted) if (element.hasPointerCapture(id)) element.releasePointerCapture(id)
        return false
      }
      if (event.pointerType !== 'touch') return false
      if (activePens.size || event.timeStamp-lastPen<350 || isPalm(event) || contacts.size>=2) return true
      canTap = !contacts.size
      contacts.set(event.pointerId,event)
      element.setPointerCapture(event.pointerId)
      return true
    },
    move(event: PointerEvent) {
      if (event.pointerType === 'pen' && activePens.has(event.pointerId)) lastPen = event.timeStamp
      if (event.pointerType !== 'touch') return false
      if (!contacts.has(event.pointerId)) return true
      if (isPalm(event)) {
        contacts.delete(event.pointerId)
        canTap = false
        return true
      }
      const previous = positions()
      if (!previous) return true
      if (canTap && Math.hypot(event.clientX-previous.x,event.clientY-previous.y)<4) return true
      canTap = false
      contacts.set(event.pointerId,event)
      const next = positions()
      if (!next) return true
      const current = camera(), scale = units()
      setCamera({
        ...current,
        center:[current.center[0]-(next.x-previous.x)*scale, current.center[1]+(next.y-previous.y)*scale],
      })
      if (previous.spread > 2 && next.spread > 2) setCamera(zoomCamera(camera(),next.spread/previous.spread,at(next.x,next.y)))
      return true
    },
    end(event: PointerEvent) {
      endPen(event)
      if (event.pointerType !== 'touch') return { handled:false }
      if (!contacts.has(event.pointerId)) return { handled:true }
      const tap = canTap && event.type === 'pointerup' && !isPalm(event) ? contacts.get(event.pointerId) : undefined
      contacts.delete(event.pointerId)
      canTap = false
      return { handled:true, tap }
    },
  }
}
