import { defineStore } from 'pinia'
import { midpoint } from '../domain/geometry'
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
  canDeleteEntity,
  canMoveFreePoint,
  type Coordinates,
  type Entity,
  type Operation,
  type Project,
} from '../domain/project'

const STORAGE_KEY = 'geodietrix-studio:project:v1'

function projectStorageKey(project: Project): string {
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
  outputType: 'point' | 'segment' | 'line' | 'ray' | 'circle',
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

function recomputeDerivedPoints(
  entities: Record<string, Entity>,
  operations: Operation[],
): Record<string, Entity> {
  const updatedEntities = { ...entities }
  for (const operation of operations) {
    if (operation.type !== 'midpoint') continue

    const [firstId, secondId] = operation.inputs
    const first = firstId ? updatedEntities[firstId] : undefined
    const second = secondId ? updatedEntities[secondId] : undefined
    if (first?.type !== 'point' || second?.type !== 'point') {
      throw new Error(`Midpoint operation "${operation.id}" requires available points`)
    }

    for (const output of operation.outputs) {
      if (output.type !== 'point') {
        throw new Error(`Midpoint operation "${operation.id}" must produce points`)
      }
      updatedEntities[output.id] = createPointEntity(
        output.id,
        output.label ?? '',
        midpoint(first.at, second.at),
        output.role,
      )
    }
  }
  return updatedEntities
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
      tool: 'select' as 'select' | 'point' | 'midpoint' | 'segment' | 'line' | 'ray' | 'circle' | 'pan',
      selectedId: null as string | null,
      segmentStartId: null as string | null,
      undoStack: [] as Project[],
      redoStack: [] as Project[],
      storageError: saved.error,
      gridVisible: true,
      snapToGrid: true,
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
    setTool(tool: 'select' | 'point' | 'midpoint' | 'segment' | 'line' | 'ray' | 'circle' | 'pan') {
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
    commit(nextProject: Project) {
      this.undoStack.push(cloneProject(this.project))
      this.redoStack = []
      this.project = { ...nextProject, updatedAt: new Date().toISOString() }
      this.persist()
    },
    addPoint(at: Coordinates): string {
      const id = `point-${crypto.randomUUID()}`
      const label = String.fromCharCode(65 + (this.points.length % 26))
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
      const entities = {
        ...this.project.scene.entities,
        [id]: createSegmentEntity(from, to, 'result'),
      }
      const operation = createOperation('segment', [from, to], id, 'segment')
      this.commit({
        ...this.project,
        scene: { entities },
        operations: [...this.project.operations, operation],
      })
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
      this.commit({
        ...this.project,
        scene: { entities: { ...this.project.scene.entities, [id]: entity } },
        operations: [...this.project.operations, operation],
      })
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
      const entities = {
        ...this.project.scene.entities,
        [id]: createCircleEntity(centerId, throughId, 'result'),
      }
      const operation = createOperation('circle', [centerId, throughId], id, 'circle')
      this.commit({
        ...this.project,
        scene: { entities },
        operations: [...this.project.operations, operation],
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
      this.commit({
        ...this.project,
        scene: { entities: recomputeDerivedPoints(entities, operations) },
        operations,
      })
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
        ...(this.project.exerciseId ? { exerciseId: this.project.exerciseId } : {}),
        scene: { entities: cloneEntities(this.baseEntities) },
      })
      this.selectedId = null
      this.segmentStartId = null
    },
    loadExercise(exerciseId: string, title: string, initialEntities: Record<string, Entity>) {
      if (this.project.exerciseId === exerciseId) return

      const baseEntities = cloneEntities(initialEntities)
      let invalidStoredProject = false
      const nextProject: Project = {
        schemaVersion: 1,
        id: `project-${exerciseId}`,
        title,
        exerciseId,
        canvas: { base: 'cartesian' },
        scene: { entities: baseEntities },
        operations: [],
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
        } else if (!this.project.exerciseId && this.project.operations.length > 0) {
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
      this.project = nextProject
      this.undoStack = []
      this.redoStack = []
      this.selectedId = null
      this.segmentStartId = null
      if (!invalidStoredProject) this.persist()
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
