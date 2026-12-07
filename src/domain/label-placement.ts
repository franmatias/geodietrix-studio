import type { Coordinates } from './project'

export function placeLabels<T extends { at: Coordinates; text: string; offset?: Coordinates }>(items: T[], scale: number) {
  type Box = { left: number; right: number; top: number; bottom: number }
  const cells = new Map<string, Box[]>()
  const cellSize = Math.max(1e-8, scale * 28)
  function keys(box: Box) {
    const addresses: string[] = []
    for (let x = Math.floor(box.left / cellSize); x <= Math.floor(box.right / cellSize); x++) {
      for (let y = Math.floor(box.bottom / cellSize); y <= Math.floor(box.top / cellSize); y++) addresses.push(`${x}:${y}`)
    }
    return addresses
  }
  function boxFor(item: T, [x, y]: Coordinates): Box {
    const left = item.at[0] + x
    const baseline = item.at[1] + y
    return { left: left - 2 * scale, right: left + Math.max(12, item.text.length * 7) * scale,
      bottom: baseline - 4 * scale, top: baseline + 12 * scale }
  }
  function reserve(box: Box) {
    for (const address of keys(box)) {
      const current = cells.get(address)
      if (current) current.push(box)
      else cells.set(address, [box])
    }
  }
  function isClear(box: Box) {
    return keys(box).every(address => (cells.get(address) ?? []).every(other =>
      box.left >= other.right || box.right <= other.left || box.top <= other.bottom || box.bottom >= other.top))
  }
  for (const item of items) if (item.offset) reserve(boxFor(item, item.offset))
  return items.map(item => {
    let offset = item.offset
    if (!offset) {
      const width = item.text.length * 7
      const choices = Array.from({ length: 5 }, (_, ring) => {
        const step = ring * 14
        return [[8+step,8+step], [8+step,-14-step], [-14-width-step,8+step], [-14-width-step,-14-step]]
      }).flat().map(([x,y]): Coordinates => [x*scale, y*scale])
      offset = choices.find(candidate => isClear(boxFor(item,candidate))) ?? choices[0]
      reserve(boxFor(item,offset))
    }
    return { ...item, position: [item.at[0]+offset[0],item.at[1]+offset[1]] as Coordinates }
  })
}
