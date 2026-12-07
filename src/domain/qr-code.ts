// ISO/IEC 18004 Model 2, byte mode, error correction L.
const parityLengths = [0,7,10,15,20,26,18,20,24,30,18,20,24,26,30,22,24,28,30,28,28,28,28,30,30,26,28,30,30,30,30,30,30,30,30,30,30,30,30,30,30]
const blockCounts = [0,1,1,1,1,1,2,2,2,2,4,4,4,4,4,6,6,6,6,7,8,8,9,9,10,12,12,12,13,14,15,16,17,18,19,19,20,21,22,24,25]

function rawWords(version: number) {
  let modules = (16 * version + 128) * version + 64
  if (version >= 2) {
    const alignments = Math.floor(version / 7) + 2
    modules -= (25 * alignments - 10) * alignments - 55
    if (version >= 7) modules -= 36
  }
  return Math.floor(modules / 8)
}

function multiply(a: number, b: number) {
  let product = 0
  for (let bit = 7; bit >= 0; bit--) {
    product = (product << 1) ^ ((product >>> 7) * 0x11d)
    if ((b >>> bit) & 1) product ^= a
  }
  return product
}

function divisor(degree: number) {
  const coefficients = Array<number>(degree).fill(0)
  coefficients[degree - 1] = 1
  let root = 1
  for (let i = 0; i < degree; i++) {
    for (let j = 0; j < degree; j++) coefficients[j] = multiply(coefficients[j], root) ^ (coefficients[j + 1] ?? 0)
    root = multiply(root, 2)
  }
  return coefficients
}

function interleave(words: number[], version: number) {
  const count = blockCounts[version], parity = parityLengths[version]
  const polynomial = divisor(parity)
  const shortBlocks = count - rawWords(version) % count
  const shortSize = Math.floor(rawWords(version) / count) - parity
  let start = 0
  const blocks = Array.from({ length: count }, (_, index) => {
    const size = shortSize + Number(index >= shortBlocks)
    const data = words.slice(start, start + size)
    start += size
    const remainder = Array<number>(parity).fill(0)
    for (const word of data) {
      const factor = word ^ remainder.shift()!
      remainder.push(0)
      for (let i = 0; i < parity; i++) remainder[i] ^= multiply(polynomial[i], factor)
    }
    return { data, remainder }
  })
  const result: number[] = []
  for (let i = 0; i <= shortSize; i++) for (const block of blocks) {
    if (i < block.data.length) result.push(block.data[i])
  }
  for (let i = 0; i < parity; i++) for (const block of blocks) result.push(block.remainder[i])
  return result
}

function alignmentPositions(version: number) {
  if (version === 1) return []
  const count = Math.floor(version / 7) + 2
  const spacing = version === 32 ? 26 : Math.ceil((version * 4 + 4) / (count * 2 - 2)) * 2
  return [6, ...Array.from({ length: count - 1 }, (_, index) => version * 4 + 10 - (count - 2 - index) * spacing)]
}

export function qrModules(url: string) {
  const bytes = new TextEncoder().encode(url)
  const capacity = (v: number) => rawWords(v) - blockCounts[v] * parityLengths[v]
  const version = Array.from({ length: 40 }, (_, i) => i + 1).find(v =>
    bytes.length * 8 + (v < 10 ? 12 : 20) <= capacity(v) * 8,
  )
  if (!version) return null
  const bits: number[] = []
  const append = (value: number, length: number) => { for (let i = length - 1; i >= 0; i--) bits.push((value >>> i) & 1) }
  append(4, 4)
  append(bytes.length, version < 10 ? 8 : 16)
  bytes.forEach(byte => append(byte, 8))
  const limit = capacity(version) * 8
  append(0, Math.min(4, limit - bits.length))
  append(0, (8 - bits.length % 8) % 8)
  const words = Array.from({ length: bits.length / 8 }, (_, i) => bits.slice(8 * i, 8 * i + 8).reduce((word, bit) => word * 2 + bit, 0))
  for (let i = 0; words.length < capacity(version); i++) words.push(i % 2 ? 0x11 : 0xec)
  const encoded = interleave(words, version)

  const size = version * 4 + 17
  const modules = Array.from({ length: size }, () => Array<boolean>(size).fill(false))
  const reserved = modules.map(row => row.slice())
  function mark(x: number, y: number, dark: boolean) {
    if (x < 0 || y < 0 || x >= size || y >= size) return
    modules[y][x] = dark
    reserved[y][x] = true
  }
  function pattern(x: number, y: number, span: number) {
    for (let dy = -span; dy <= span; dy++) for (let dx = -span; dx <= span; dx++) {
      const distance = Math.max(Math.abs(dx), Math.abs(dy))
      mark(x + dx, y + dy, span === 4 ? distance !== 2 && distance !== 4 : distance !== 1)
    }
  }
  for (let i = 0; i < size; i++) {
    mark(i, 6, i % 2 === 0)
    mark(6, i, i % 2 === 0)
  }
  pattern(3, 3, 4)
  pattern(3, size - 4, 4)
  pattern(size - 4, 3, 4)
  const positions = alignmentPositions(version)
  const last = positions.length - 1
  positions.forEach((y, row) => positions.forEach((x, column) => {
    if ((row === 0 && (column === 0 || column === last)) || (row === last && column === 0)) return
    pattern(x, y, 2)
  }))

  // Error correction L and mask 0 are encoded with the BCH format polynomial.
  let remainder = 8
  for (let i = 0; i < 10; i++) remainder = (remainder << 1) ^ ((remainder >>> 9) * 0x537)
  const format = ((8 << 10) | remainder) ^ 0x5412
  const formatBit = (i: number) => ((format >>> i) & 1) === 1
  for (let i = 0; i <= 5; i++) mark(8, i, formatBit(i))
  mark(8, 7, formatBit(6))
  mark(8, 8, formatBit(7))
  mark(7, 8, formatBit(8))
  for (let i = 9; i < 15; i++) mark(14 - i, 8, formatBit(i))
  for (let i = 0; i < 8; i++) mark(size - 1 - i, 8, formatBit(i))
  for (let i = 8; i < 15; i++) mark(8, size - 15 + i, formatBit(i))
  mark(8, size - 8, true)
  if (version >= 7) {
    let spare = version
    for (let i = 0; i < 12; i++) spare = (spare << 1) ^ ((spare >>> 11) * 0x1f25)
    const data = (version << 12) | spare
    for (let i = 0; i < 18; i++) {
      const a = size - 11 + i % 3, b = Math.floor(i / 3), dark = ((data >>> i) & 1) === 1
      mark(a, b, dark)
      mark(b, a, dark)
    }
  }
  let bit = 0
  let rising = true
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right--
    for (let vertical = 0; vertical < size; vertical++) {
      const y = rising ? size - 1 - vertical : vertical
      for (let x = right; x > right - 2; x--) {
        if (reserved[y][x]) continue
        const dark = bit < encoded.length * 8 && ((encoded[bit >>> 3] >>> (7 - (bit & 7))) & 1) === 1
        modules[y][x] = dark !== ((x + y) % 2 === 0)
        bit++
      }
    }
    rising = !rising
  }
  return modules
}

export function qrPath(modules: boolean[][]) {
  return modules.flatMap((row, y) => row.flatMap((dark, x) => dark ? [`M${x + 4} ${y + 4}h1v1h-1z`] : [])).join('')
}
