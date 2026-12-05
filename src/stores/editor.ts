import { defineStore } from 'pinia'
import { circularArc, midpoint } from '../domain/geometry'
import { circleIntersection, resolveDerivedPoints } from '../domain/construction'
import { paintDefaults, type DrawingRole, type LineStyle } from '../domain/line-style'
import { spatialPlane } from '../domain/dihedral-plane'
import { ConicSchema } from '../domain/conic'
import { ClosedCurveSchema, directedUnit, enclosesArea, type DimensionMark, type DirectionMode } from '../domain/annotations'
import { translatedProject } from '../domain/translation'
import {
  createCircleEntity,
  createLineEntity,
  createPointEntity,
  createRayEntity,
  createSegmentEntity,
  EntitySchema,
  getCircleEntities,
  getLineEntities,
  getPointEntities,
  getRayEntities,
  getSegmentEntities,
  ProjectSchema,
  projectHasValidReferences,
  canDeleteEntity,
  canMoveFreePoint,
  isStroke,
  presentationOf,
  type Coordinates,
  type Entity,
  type Operation,
  type Presentation,
  type Project,
  type SpatialCoordinates,
} from '../domain/project'

const STORAGE_KEY = 'geodietrix-studio:project:v1'
export const FREE_DRAFT_ID = 'draft-editor'
export type Tool = 'select' | 'point' | 'midpoint' | 'segment' | 'line' | 'ray' | 'circle' | 'arc' | 'intersect' | 'pan' | 'd-point' | 'd-plane' | 'conic'
  | 'erase' | 'move' | 'label' | DirectionMode | 'closed-curve' | 'fill' | 'measure'

function projectStorageKey(project: Pick<Project, 'exerciseId'>): string {
  return project.exerciseId ? `${STORAGE_KEY}:${project.exerciseId}` : STORAGE_KEY
}

function createEmptyProject(): Project {
  return {
    schemaVersion: 1,
    id: 'local-practice',
    title: 'Lienzo de práctica',
    canvas: { base: 'cartesian' },
    scene: { entities: {} },
    operations: [],
    updatedAt: new Date().toISOString(),
  }
}

function cloneProject(project: Project): Project {
  return ProjectSchema.parse(JSON.parse(JSON.stringify(project)))
}

function createOperation(
  type: Operation['type'],
  inputs: string[],
  outputId: string,
  outputType: Operation['outputs'][number]['type'],
  label?: string,
  coordinates?: Coordinates,
): Operation {
  return {
    id: `op-${crypto.randomUUID()}`,
    type,
    inputs,
    ...(coordinates ? { params: { at: [coordinates[0], coordinates[1]] } } : {}),
    outputs: [
      {
        id: outputId,
        type: outputType,
        ...(label ? { label } : {}),
        role: 'result',
      },
    ],
  }
}

function readProject(): { project: Project; error: string | null } {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (!saved) return { project: createEmptyProject(), error: null }

    const parsed: unknown = JSON.parse(saved)
    const result = ProjectSchema.safeParse(parsed)
    if (!result.success) {
      return { project: createEmptyProject(), error: 'invalid' }
    }

    return { project: result.data, error: null }
  } catch (error) {
    return {
      project: createEmptyProject(),
      error: error instanceof Error ? error.message : String(error),
    }
  }
}

export const useEditorStore = defineStore('editor', {
  state: () => {
    const saved = readProject()
    return {
      project: saved.project,
      baseEntities: {} as Record<string, Entity>,
      tool: 'select' as Tool,
      selectedId: null as string | null,
      segmentStartId: null as string | null,
      undoStack: [] as Project[],
      redoStack: [] as Project[],
      storageError: saved.error,
      gridVisible: true,
      snapToGrid: true,
      strokePaint: { ...paintDefaults },
    }
  },
  getters: {
    points: (state) => getPointEntities(state.project),
    segments: (state) => getSegmentEntities(state.project),
    lines: (state) => getLineEntities(state.project),
    rays: (state) => getRayEntities(state.project),
    circles: (state) => getCircleEntities(state.project),
    canUndo: (state) => state.undoStack.length > 0,
    canRedo: (state) => state.redoStack.length > 0,
    canMoveFreePoint: (state) => (id: string) => canMoveFreePoint(state.project, id),
    canDeleteEntity: (state) => (id: string) => canDeleteEntity(state.project, id),
  },
  actions: {
    addLabel(text: string, at: Coordinates) {
      const clean = text.trim().slice(0, 120)
      if (!clean || !at.every(Number.isFinite)) return null
      const id = `label-${crypto.randomUUID()}`
      const position: [number, number] = [...at]
      const operation = { ...createOperation('label', [], id, 'label', clean), params: { text: clean, at: position } }
      return this.addStroke(id, { type: 'label', role: 'result', text: clean, at: position }, operation)
    },
    addClosedCurve(points: Coordinates[]) {
      const parsed = ClosedCurveSchema.safeParse(points)
      if (!parsed.success || !enclosesArea(parsed.data)) return null
      const id = `curve-${crypto.randomUUID()}`
      const vertices = parsed.data
      const operation = { ...createOperation('closed-curve', [], id, 'closed-curve'), params: { vertices } }
      return this.addStroke(id, { type: 'closed-curve', role: 'result', vertices }, operation)
    },
    addDirectedSegment(mode: Exclude<DirectionMode, 'parallel-line'>, from: string, to: string, anchor: string, length: number) {
      return this.addDirectedStroke(mode, from, to, anchor, length)
    },
    addDirectedStroke(mode: DirectionMode, from: string, to: string, anchor: string, length: number) {
      const [a, b, start] = [from, to, anchor].map((id) => this.project.scene.entities[id])
      if (a?.type !== 'point' || b?.type !== 'point' || start?.type !== 'point' || a.available === false || b.available === false ||
        start.available === false || !directedUnit(a.at, b.at, mode) || !Number.isFinite(length) || Math.abs(length) <= 1e-8) return null
      const type = mode === 'parallel-line' ? 'line' : 'segment'
      const id = `${type}-${crypto.randomUUID()}`
      const tip = `point-${crypto.randomUUID()}`
      const { role, style } = this.strokePaint
      const operation: Operation = {
        id: `op-${crypto.randomUUID()}`, type: mode, inputs: [from, to, anchor], params: { length },
        outputs: [{ id: tip, type: 'point', role: 'aux', visible: false }, { id, type, role, style }],
      }
      const stroke: Entity = { type, from: anchor, to: tip, role, style }
      const project = {
        ...this.project,
        scene: { ...this.project.scene, entities: { ...this.project.scene.entities, [id]: stroke } },
        operations: [...this.project.operations, operation],
      }
      this.commit({ ...project, scene: { ...project.scene, entities: resolveDerivedPoints(project) } })
      return id
    },
    setSegmentMarks(id: string, side: 'from' | 'to' | 'both', mark?: DimensionMark) {
      const entity = this.project.scene.entities[id]
      if (entity?.type !== 'segment' || !canDeleteEntity(this.project, id)) return false
      const marks = { ...entity.marks }
      for (const end of side === 'both' ? ['from', 'to'] as const : [side]) {
        if (mark) marks[end] = mark
        else delete marks[end]
      }
      this.updatePresentation(id, { marks })
      return true
    },
    translateEntity(id: string, delta: Coordinates) {
      const result = translatedProject(this.project, id, delta)
      if (result) this.commit(result)
    },
    hasFreeDraftOperations() {
      if (this.project.exerciseId === FREE_DRAFT_ID) return this.project.operations.length > 0
      const saved = localStorage.getItem(projectStorageKey({ exerciseId: FREE_DRAFT_ID }))
      if (!saved) return false
      const parsed = ProjectSchema.safeParse(JSON.parse(saved))
      if (!parsed.success) throw new Error('No se pudo leer el borrador anterior del editor.')
      return parsed.data.operations.length > 0
    },
    setTool(tool: Tool) {
      this.tool = tool
      this.segmentStartId = null
    },
    setSelection(id: string | null) {
      this.selectedId = id
    },
    toggleGrid() {
      this.gridVisible = !this.gridVisible
    },
    toggleSnap() {
      this.snapToGrid = !this.snapToGrid
    },
    setStrokePaint(style: LineStyle | undefined, role: DrawingRole, id?: string) {
      if (!id) {
        this.strokePaint = { style, role }
        return
      }
      const current = this.project.scene.entities[id]
      if (!current || !isStroke(current) || current.role === 'data' || current.locked) return
      this.updatePresentation(id, { style }, role)
    },
    updatePresentation(id: string, changes: Presentation, role?: DrawingRole) {
      const current = this.project.scene.entities[id]
      if (!current) return
      const changed = { ...current, ...changes, role: role ?? current.role }
      if (JSON.stringify(changed) === JSON.stringify(current)) return
      const operations = this.project.operations.map((operation) => {
        if (!operation.outputs.some((output) => output.id === id)) return operation
        return {
          ...operation,
          outputs: operation.outputs.map((output) => output.id === id
            ? {
                ...output, ...presentationOf(changed), ...changes, role: role ?? output.role,
                ...('style' in changes && !changes.style && operation.style ? { style: {} } : {}),
              } : output),
        }
      })
      this.commit({
        ...this.project,
        scene: { ...this.project.scene, entities: { ...this.project.scene.entities, [id]: changed } },
        operations,
      })
    },
    addStroke(id: string, entity: Entity, operation: Operation) {
      const { role, style } = this.strokePaint
      const stored = { ...operation, outputs: operation.outputs.map((output) => ({ ...output, role, ...(style ? { style } : {}) })) }
      this.commit({
        ...this.project,
        scene: { ...this.project.scene, entities: { ...this.project.scene.entities, [id]: { ...entity, role, ...(style ? { style } : {}) } } },
        operations: [...this.project.operations, stored],
      })
      return id
    },
    commit(nextProject: Project) {
      this.undoStack.push(cloneProject(this.project))
      this.redoStack = []
      this.project = { ...nextProject, updatedAt: new Date().toISOString() }
      this.persist()
    },
    importProject(input: unknown) {
      const result = ProjectSchema.safeParse(input)
      if (!result.success || !projectHasValidReferences(result.data)) throw new Error('El fichero no contiene un proyecto válido de GeoDietrix Studio.')
      const imported = result.data
      if (imported.exerciseId !== this.project.exerciseId || imported.canvas.base !== this.project.canvas.base) {
        throw new Error('Abre el ejercicio al que pertenece este proyecto antes de importarlo.')
      }
      if (imported.operations.some(({ outputs }) => outputs.some(({ id }) => Object.hasOwn(this.baseEntities, id)))) {
        throw new Error('Una operación importada sobrescribe un dato del enunciado.')
      }
      const entities = { ...imported.scene.entities, ...cloneEntities(this.baseEntities) }
      const project = { ...imported, canvas: this.project.canvas, scene: { ...imported.scene, entities } }
      this.commit({ ...project, scene: { ...project.scene, entities: resolveDerivedPoints(project) } })
      this.selectedId = null
      this.segmentStartId = null
    },
    addPoint(at: Coordinates, named = true): string {
      const id = `point-${crypto.randomUUID()}`
      const label = named ? String.fromCharCode(65 + (this.points.filter(([, point]) => point.label).length % 26)) : ''
      const entities = {
        ...this.project.scene.entities,
        [id]: createPointEntity(id, label, at, 'result'),
      }
      const operation = createOperation('create-point', [], id, 'point', label, at)
      this.commit({
        ...this.project,
        scene: { entities },
        operations: [...this.project.operations, operation],
      })
      return id
    },
    addMidpoint(firstId: string, secondId: string): string {
      const first = this.project.scene.entities[firstId]
      const second = this.project.scene.entities[secondId]
      if (first?.type !== 'point' || second?.type !== 'point') {
        throw new Error('A midpoint requires two point entities')
      }
      if (firstId === secondId) {
        throw new Error('A midpoint requires two distinct points')
      }

      const id = `point-${crypto.randomUUID()}`
      const label = String.fromCharCode(65 + (this.points.length % 26))
      const entities = {
        ...this.project.scene.entities,
        [id]: createPointEntity(id, label, midpoint(first.at, second.at), 'result'),
      }
      const operation = createOperation('midpoint', [firstId, secondId], id, 'point', label)
      this.commit({
        ...this.project,
        scene: { entities },
        operations: [...this.project.operations, operation],
      })
      return id
    },
    addSegment(from: string, to: string) {
      const id = `segment-${crypto.randomUUID()}`
      const operation = createOperation('segment', [from, to], id, 'segment')
      return this.addStroke(id, createSegmentEntity(from, to, 'result'), operation)
    },
    addLine(from: string, to: string) {
      this.addLinearEntity('line', from, to)
    },
    addRay(from: string, to: string) {
      this.addLinearEntity('ray', from, to)
    },
    addLinearEntity(type: 'line' | 'ray', from: string, to: string) {
      const start = this.project.scene.entities[from]
      const through = this.project.scene.entities[to]
      if (start?.type !== 'point' || through?.type !== 'point') {
        throw new Error(`A ${type} requires two point entities`)
      }
      if (start.at[0] === through.at[0] && start.at[1] === through.at[1]) {
        throw new Error(`A ${type} requires two distinct points`)
      }

      const id = `${type}-${crypto.randomUUID()}`
      const entity = type === 'line'
        ? createLineEntity(from, to, 'result')
        : createRayEntity(from, to, 'result')
      const operation = createOperation(type, [from, to], id, type)
      return this.addStroke(id, entity, operation)
    },
    addCircle(centerId: string, throughId: string) {
      const center = this.project.scene.entities[centerId]
      const through = this.project.scene.entities[throughId]
      if (center?.type !== 'point' || through?.type !== 'point') {
        throw new Error('A circle requires two point entities')
      }
      if (centerId === throughId || (center.at[0] === through.at[0] && center.at[1] === through.at[1])) {
        throw new Error('A circle requires a positive radius')
      }

      const id = `circle-${crypto.randomUUID()}`
      const operation = createOperation('circle', [centerId, throughId], id, 'circle')
      return this.addStroke(id, createCircleEntity(centerId, throughId, 'result'), operation)
    },
    addCircleIntersection(firstId: string, secondId: string, branch: number): string | null {
      const position = circleIntersection(this.project, firstId, secondId, branch)
      if (!position) return null
      const id = `point-${crypto.randomUUID()}`
      const label = String.fromCharCode(65 + (this.points.length % 26))
      const operation = { ...createOperation('intersect', [firstId, secondId], id, 'point', label), branch }
      this.commit({
        ...this.project,
        scene: { entities: { ...this.project.scene.entities, [id]: createPointEntity(id, label, position, 'result') } },
        operations: [...this.project.operations, operation],
      })
      return id
    },
    addArc(center: string, from: string, to: string, ccw: boolean) {
      const points = [center, from, to].map((id) => this.project.scene.entities[id])
      const [a, b, c] = points
      if (a?.type !== 'point' || b?.type !== 'point' || c?.type !== 'point' || !circularArc(a.at, b.at, c.at, ccw)) return null
      const id = `arc-${crypto.randomUUID()}`
      const operation = { ...createOperation('arc', [center, from, to], id, 'arc'), params: { ccw } }
      return this.addStroke(id, { type: 'arc', role: 'result', center, from, to, ccw }, operation)
    },
    addDihedralPoint(coords: SpatialCoordinates) {
      const id = `point-${crypto.randomUUID()}`
      const existing = new Set(Object.values(this.project.scene.entities).flatMap((entity) =>
        entity.type === 'd-point' ? [entity.label] : [],
      ))
      let index = 0
      let label = 'A'
      while (existing.has(label)) {
        index++
        label = String.fromCharCode(65 + index % 26) + (index >= 26 ? Math.floor(index / 26) : '')
      }
      const at: [number, number, number] = [...coords]
      const operation: Operation = {
        id: `op-${crypto.randomUUID()}`, type: 'd-point', inputs: [], params: { coords: at },
        outputs: [{ id, type: 'd-point', role: 'result', label }],
      }
      this.commit({
        ...this.project,
        scene: { entities: { ...this.project.scene.entities, [id]: { type: 'd-point', role: 'result', label, coords: at } } },
        operations: [...this.project.operations, operation],
      })
      return id
    },
    addDihedralPlane(points: [string, string, string]) {
      const [a, b, c] = points.map((id) => this.project.scene.entities[id])
      if (a?.type !== 'd-point' || b?.type !== 'd-point' || c?.type !== 'd-point' || !spatialPlane([a.coords, b.coords, c.coords])) return null
      const id = `plane-${crypto.randomUUID()}`
      const used = new Set(Object.values(this.project.scene.entities).flatMap((entity) => entity.type === 'd-plane' ? [entity.label] : []))
      let index = 1
      while (used.has(`α${index}`)) index++
      const label = `α${index}`
      const operation = createOperation('d-plane', points, id, 'd-plane', label)
      this.commit({
        ...this.project,
        scene: { ...this.project.scene, entities: { ...this.project.scene.entities, [id]: { type: 'd-plane', role: 'result', label, by: { points } } } },
        operations: [...this.project.operations, operation],
      })
      return id
    },
    addConic(input: unknown) {
      const curve = ConicSchema.safeParse(input)
      if (!curve.success) return null
      const id = `conic-${crypto.randomUUID()}`
      const operation = { ...createOperation('conic', [], id, 'conic'), params: curve.data }
      return this.addStroke(id, { type: 'conic', role: 'result', curve: curve.data }, operation)
    },
    moveDihedralPoint(id: string, coords: SpatialCoordinates) {
      const point = this.project.scene.entities[id]
      if (point?.type !== 'd-point' || point.role === 'data' || point.locked) return
      if (point.coords.every((value, index) => value === coords[index])) return
      const at: [number, number, number] = [...coords]
      const operations = this.project.operations.map((operation) =>
        operation.type === 'd-point' && operation.outputs.some((output) => output.id === id)
          ? { ...operation, params: { ...operation.params, coords: at } } : operation,
      )
      this.commit({
        ...this.project,
        scene: { entities: { ...this.project.scene.entities, [id]: { ...point, coords: at } } },
        operations,
      })
    },
    movePoint(id: string, at: Coordinates) {
      if (!canMoveFreePoint(this.project, id)) {
        throw new Error(`Entity "${id}" is not a free point and cannot be moved`)
      }

      const current = this.project.scene.entities[id]
      if (current?.type !== 'point') {
        throw new Error(`Entity "${id}" is not a point`)
      }
      if (current.at[0] === at[0] && current.at[1] === at[1]) return

      const entities = {
        ...this.project.scene.entities,
        [id]: { ...current, at: [at[0], at[1]] as [number, number] },
      }
      const operations = this.project.operations.map((operation) =>
        operation.type === 'create-point' &&
        operation.outputs.some((output) => output.id === id)
          ? {
              ...operation,
              params: { ...operation.params, at: [at[0], at[1]] },
            }
          : operation,
      )
      const project = { ...this.project, scene: { entities }, operations }
      this.commit({ ...project, scene: { entities: resolveDerivedPoints(project) } })
    },
    deleteEntity(id: string) {
      if (!canDeleteEntity(this.project, id)) {
        throw new Error(`Entity "${id}" is fixed exercise data or does not exist`)
      }

      const removedIds = new Set([id])
      let changed = true
      while (changed) {
        changed = false
        for (const operation of this.project.operations) {
          if (
            operation.inputs.some((input) => removedIds.has(input)) ||
            operation.outputs.some((output) => removedIds.has(output.id))
          ) {
            for (const output of operation.outputs) {
              if (!removedIds.has(output.id)) {
                removedIds.add(output.id)
                changed = true
              }
            }
          }
        }
      }

      const entities = Object.fromEntries(
        Object.entries(this.project.scene.entities).filter(([entityId]) => !removedIds.has(entityId)),
      )
      const operations = this.project.operations.filter(
        (operation) => !operation.outputs.some((output) => removedIds.has(output.id)),
      )
      this.commit({
        ...this.project,
        scene: { entities },
        operations,
      })
      if (this.selectedId === id) this.selectedId = null
      this.segmentStartId = null
    },
    clearProject() {
      this.commit({
        ...createEmptyProject(),
        id: this.project.id,
        title: this.project.title,
        canvas: this.project.canvas,
        ...(this.project.exerciseId ? { exerciseId: this.project.exerciseId } : {}),
        scene: { entities: cloneEntities(this.baseEntities) },
      })
      this.selectedId = null
      this.segmentStartId = null
    },
    loadExercise(exerciseId: string, title: string, initialEntities: Record<string, Entity>, canvas: Project['canvas'] = { base: 'cartesian' }, source?: Project) {
      if (this.project.exerciseId === exerciseId) return

      const baseEntities = cloneEntities(initialEntities)
      let invalidStoredProject = false
      const nextProject: Project = {
        schemaVersion: 1,
        id: `project-${exerciseId}`,
        title,
        exerciseId,
        canvas,
        scene: { entities: source ? cloneEntities(source.scene.entities) : baseEntities },
        operations: source ? cloneProject(source).operations : [],
        updatedAt: new Date().toISOString(),
      }

      try {
        const saved = localStorage.getItem(projectStorageKey(nextProject))
        if (saved) {
          const result = ProjectSchema.safeParse(JSON.parse(saved))
          if (!result.success || result.data.exerciseId !== exerciseId) {
            this.storageError = 'invalid'
            invalidStoredProject = true
          } else {
            Object.assign(nextProject, result.data)
          }
        } else if (!source && !this.project.exerciseId && this.project.operations.length > 0) {
          Object.assign(nextProject, this.project, {
            exerciseId,
            title,
            scene: {
              entities: {
                ...this.project.scene.entities,
                ...baseEntities,
              },
            },
          })
        }
      } catch (error) {
        this.storageError = error instanceof Error ? error.message : String(error)
        invalidStoredProject = true
      }

      this.baseEntities = baseEntities
      if (exerciseId !== FREE_DRAFT_ID && !source) nextProject.canvas = canvas
      this.project = nextProject
      this.tool = 'select'
      this.gridVisible = !!nextProject.canvas.grid || nextProject.canvas.base === 'cartesian'
      this.snapToGrid = nextProject.canvas.grid?.snap ?? nextProject.canvas.base === 'cartesian'
      this.undoStack = []
      this.redoStack = []
      this.selectedId = null
      this.segmentStartId = null
      if (!invalidStoredProject) this.persist()
    },
    setGrid(grid: Project['canvas']['grid']) {
      this.commit({ ...this.project, canvas: { ...this.project.canvas, grid } })
    },
    undo() {
      const previous = this.undoStack.pop()
      if (!previous) return
      this.redoStack.push(cloneProject(this.project))
      this.project = previous
      this.persist()
      this.selectedId = null
      this.segmentStartId = null
    },
    redo() {
      const next = this.redoStack.pop()
      if (!next) return
      this.undoStack.push(cloneProject(this.project))
      this.project = next
      this.persist()
      this.selectedId = null
      this.segmentStartId = null
    },
    persist() {
      try {
        localStorage.setItem(projectStorageKey(this.project), JSON.stringify(this.project))
        this.storageError = null
      } catch (error) {
        this.storageError = error instanceof Error ? error.message : String(error)
      }
    },
  },
})

function cloneEntities(entities: Record<string, Entity>): Record<string, Entity> {
  return Object.fromEntries(
    Object.entries(entities).map(([id, entity]) => [id, EntitySchema.parse(entity)]),
  )
}
