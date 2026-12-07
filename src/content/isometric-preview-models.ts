import { block } from '../domain/solid'
import { advancedIsometricModels } from './advanced-isometric-models'

// The eight original sheets use three solids, with different drawing scales.
const staircase = block(5, 3, 3).filter(([x, , z]) => x < 2 || z === 0)
const lSupport = block(4, 4, 3).filter(([x, y, z]) => z < 2 || x < 2 || y === 0)
const passage = block(5, 3, 4).filter(([x, , z]) => x < 1 || x > 2 || z >= 2)

export const isometricPreviewModels = new Map([
  ...advancedIsometricModels.map(({ id, model }) => [id, model] as const),
  ['isometrica-bancada-escalonada', staircase],
  ['isometrica-detallada-1', staircase],
  ['isometrica-detallada-2', staircase],
  ['isometrica-apoyo-en-ele', lSupport],
  ['isometrica-detallada-3', lSupport],
  ['isometrica-soporte-con-paso', passage],
  ['isometrica-detallada-4', passage],
  ['isometrica-detallada-5', passage],
])
