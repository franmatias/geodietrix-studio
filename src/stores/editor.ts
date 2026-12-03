import { defineStore } from 'pinia'
import {
  createPointEntity,
  createSegmentEntity,
  getPointEntities,
  getSegmentEntities,
  ProjectSchema,
  type Coordinates,
  type Operation,
  type Project,
} from '../domain/project'

const STORAGE_KEY = 'geodietrix-studio:project:v1'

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
  outputType: 'point' | 'segment',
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
      tool: 'select' as 'select' | 'point' | 'segment' | 'pan',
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
    canUndo: (state) => state.undoStack.length > 0,
    canRedo: (state) => state.redoStack.length > 0,
  },
  actions: {
    setTool(tool: 'select' | 'point' | 'segment' | 'pan') {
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
        [id]: createPointEntity(id, label, at),
      }
      const operation = createOperation('create-point', [], id, 'point', label, at)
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
        [id]: createSegmentEntity(from, to),
      }
      const operation = createOperation('segment', [from, to], id, 'segment')
      this.commit({
        ...this.project,
        scene: { entities },
        operations: [...this.project.operations, operation],
      })
    },
    clearProject() {
      this.commit({ ...createEmptyProject(), id: this.project.id, title: this.project.title })
      this.selectedId = null
      this.segmentStartId = null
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
        localStorage.setItem(STORAGE_KEY, JSON.stringify(this.project))
        this.storageError = null
      } catch (error) {
        this.storageError = error instanceof Error ? error.message : String(error)
      }
    },
  },
})
