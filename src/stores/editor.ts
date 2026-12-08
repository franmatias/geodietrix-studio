import { collectPolyline, explodeParts } from '../domain/polyline-project'
import { PolylineSchema } from '../domain/polyline'
import { defineStore } from 'pinia'
import { drawingStorage } from '../domain/technical-storage'
import { TechnicalRecipeSchema, toolSpec } from '../domain/technical-tools'
import { PointRecipeSchema } from '../domain/point-constraints'
import { PolygonSchema } from '../domain/polygon'
import { resolveTechnical } from '../domain/technical-scene'
import { circularArc, midpoint } from '../domain/geometry'
import { circleIntersection, resolveDerivedPoints } from '../domain/construction'
import { paintDefaults, type DrawingRole, type LineStyle } from '../domain/line-style'
import { spatialPlane } from '../domain/dihedral-plane'
import { ConicSchema } from '../domain/conic'
import { ArcSettingsSchema, ClosedCurveSchema, directionIsLine, directedUnit, enclosesArea, isDirectionMode, labelModeFor, nextSequenceLabel, type ArcSettings, type DimensionMark, type DirectionMode, type LabelMode, type SegmentMarks } from '../domain/annotations'
import { spatiallyTransformedProject, translatedProject } from '../domain/translation'
import { copySelection, moveSelection } from '../domain/selection-copy'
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
export type DrawingAnchor = { at: Coordinates; id?: string }
export type Tool = 'select' | 'point' | 'midpoint' | 'segment' | 'line' | 'ray' | 'circle' | 'arc' | 'intersect' | 'pan' | 'd-point' | 'd-plane' | 'conic'
  | 'erase' | 'move' | 'label' | DirectionMode | 'closed-curve' | 'polygon' | 'polyline' | 'isocircle' | 'fill' | 'measure' | 'angle-segment' | 'measurement-hud'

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
    const saved = drawingStorage.getItem(STORAGE_KEY)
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
    addTechnical(input:unknown,refs:string[],labelMode:LabelMode='upper') {
      const parsed=TechnicalRecipeSchema.safeParse(input)
      if(!parsed.success) return null
      const spec=toolSpec(parsed.data.mode)
      const label=spec.label
      const entity={type:'technical',role:'result',label,recipe:parsed.data,refs} as const
      const drawing=resolveTechnical(entity,this.project.scene.entities)
      if(!drawing) return null
      const id=`technical-${crypto.randomUUID()}`
      if(spec.point&&drawing.point) {
        const name=nextSequenceLabel(this.points.map(([,point])=>point.label),labelMode)
        const point=createPointEntity(id,name,drawing.point,'result')
        const operation=createOperation('technical-point',refs,id,'point',name)
        if (labelMode==='none') {
          point.showPoint=true
          operation.outputs[0].showPoint=true
        }
        return this.addStroke(id,point,{...operation,params:parsed.data})
      }
      return this.addStroke(id,entity,{...createOperation('technical',refs,id,'technical',label),params:parsed.data})
    },
    constrainPoint(id: string, input: unknown, refs: string[]) {
      if (!canDeleteEntity(this.project,id) || refs.includes(id)) return false
      const recipe=PointRecipeSchema.safeParse(input)
      if (!recipe.success) return false
      const index=this.project.operations.findIndex(op=>
        (op.type==='create-point'||op.type==='technical-point') && op.outputs.length===1 && op.outputs[0].id===id)
      if (index<0) return false
      const operations=[...this.project.operations]
      operations[index]={...operations[index],type:'technical-point',inputs:refs,params:recipe.data}
      const generated=new Set(operations.flatMap(op=>op.outputs.map(output=>output.id)))
      const available=new Set(Object.keys(this.project.scene.entities).filter(key=>!generated.has(key)))
      const ordered: Operation[]=[]
      while(operations.length){
        const ready=operations.findIndex(op=>op.inputs.every(key=>available.has(key)))
        if(ready<0) return false
        const [operation]=operations.splice(ready,1)
        operation.outputs.forEach(output=>available.add(output.id))
        ordered.push(operation)
      }
      const next={...this.project,operations:ordered}
      if (!projectHasValidReferences(next)) return false
      const entities=resolveDerivedPoints(next)
      const result=entities[id]
      if(result?.type!=='point'||result.available===false) return false
      this.commit({...next,scene:{entities}})
      return true
    },
    setCanvasOptions(options:Partial<Project['canvas']>) {
      this.commit({...this.project,canvas:{...this.project.canvas,...options}})
    },
    updateTechnical(id: string, input: unknown, refs: string[]) {
      const old = this.project.scene.entities[id]
      const parsed = TechnicalRecipeSchema.safeParse(input)
      if (old?.type !== 'technical' || !parsed.success || toolSpec(parsed.data.mode).point || !canDeleteEntity(this.project, id)) return false
      const entity = { ...old, recipe: parsed.data, refs, label: toolSpec(parsed.data.mode).label }
      if (!resolveTechnical(entity, this.project.scene.entities)) return false
      const operations = this.project.operations.map(op => op.outputs.some(output => output.id === id)
        ? { ...op, inputs: refs, params: parsed.data, outputs: op.outputs.map(output => ({ ...output, label: entity.label })) } : op)
      const project = { ...this.project, operations, scene: { entities: { ...this.project.scene.entities, [id]: entity } } }
      if (!projectHasValidReferences(project)) return false
      this.commit(project)
      return true
    },
    duplicateSelected() {
      if (!this.selectedId) return null
      const copy=copySelection(this.project,[this.selectedId],[8,-8,0])
      if (!copy) return null
      this.commit(copy.project)
      return copy.ids[0]
    },
    layerMembers(layer:string) {
      return Object.keys(this.project.scene.entities).filter(id=>this.project.scene.entities[id].layer===layer &&
        this.project.scene.entities[id].role!=='data')
    },
    duplicateLayer(layer:string) {
      const ids=this.layerMembers(layer)
      const existing=new Set(Object.values(this.project.scene.entities).map(entity=>entity.layer))
      const base=layer.slice(0,49)
      let name=`${base} · copia`
      for (let index=2;existing.has(name);index++) name=`${base} · copia ${index}`
      const copy=copySelection(this.project,ids,[8,-8,0],name)
      if (!copy) return null
      this.commit(copy.project)
      return name
    },
    moveLayer(layer:string,delta:SpatialCoordinates) {
      const result=moveSelection(this.project,this.layerMembers(layer),delta)
      if (!result) return false
      this.commit(result)
      return true
    },
    updateLayer(layer:string,change:'lock'|'unlock'|'front'|'back') {
      const ids=this.layerMembers(layer)
      if (!ids.length || (change!=='lock' && change!=='unlock' && ids.some(id=>!this.canDeleteEntity(id)))) return false
      const max=Object.values(this.project.scene.entities).reduce((rank,e)=>Math.max(rank,e.order??0),0)
      const min=Object.values(this.project.scene.entities).reduce((rank,e)=>Math.min(rank,e.order??0),0)
      const ordered=ids.sort((a,b)=>(this.project.scene.entities[a].order??0)-(this.project.scene.entities[b].order??0))
      const changes=new Map<string,Presentation>(ordered.map((id,index)=>[id,change==='lock'||change==='unlock'
        ? {locked:change==='lock'} : {order:change==='front'?max+index+1:min-ids.length+index}]))
      const entities=Object.fromEntries(Object.entries(this.project.scene.entities).map(([id,e])=>[id,changes.has(id)?{...e,...changes.get(id)}:e]))
      const operations=this.project.operations.map(op=>({...op,outputs:op.outputs.map(output=>({...output,...changes.get(output.id)}))}))
      this.commit({...this.project,scene:{entities},operations})
      return true
    },
    deleteLayer(layer:string) {
      return this.deleteEntities(this.layerMembers(layer))
    },
    setLayerVisibility(layer:string,visible:boolean) {
      const entities=Object.fromEntries(Object.entries(this.project.scene.entities).map(([id,e])=>[id,
        (e.layer??'General')===layer?{...e,visible}:e]))
      const operations=this.project.operations.map(op=>({...op,outputs:op.outputs.map(output=>({...output,visible:entities[output.id]?.visible}))}))
      this.commit({...this.project,scene:{entities},operations})
    },
    groupEntities(ids: string[], layer: string) {
      const selected = new Set(ids)
      const group = layer.trim().slice(0, 60) || undefined
      const entities = Object.fromEntries(Object.entries(this.project.scene.entities).map(([id,e]) =>
        [id, selected.has(id) && canDeleteEntity(this.project,id) ? { ...e, layer: group } : e]))
      const operations = this.project.operations.map(op => ({ ...op,
        outputs: op.outputs.map(output => selected.has(output.id) ? { ...output, layer: entities[output.id]?.layer } : output) }))
      this.commit({ ...this.project, scene:{ entities }, operations })
    },
    reorderSelected(front: boolean) {
      if (!this.selectedId || !canDeleteEntity(this.project,this.selectedId)) return
      const order = Object.values(this.project.scene.entities).reduce((rank,e) =>
        front ? Math.max(rank,e.order ?? 0) : Math.min(rank,e.order ?? 0), 0)
      this.updatePresentation(this.selectedId,{ order: order+(front ? 1 : -1) })
    },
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
      const weights=vertices.map(()=>1)
      const operation = { ...createOperation('closed-curve', [], id, 'closed-curve'), params: { vertices, weights } }
      return this.addStroke(id, { type: 'closed-curve', role: 'result', vertices, weights }, operation)
    },
    addPolygon(input:unknown) {
      const shape=PolygonSchema.safeParse(input)
      if(!shape.success)return null
      const id=`polygon-${crypto.randomUUID()}`
      const operation={...createOperation('polygon',[],id,'polygon'),params:{polygon:shape.data}}
      return this.addStroke(id,{type:'polygon',role:'result',polygon:shape.data},operation)
    },
    addDirectedSegment(mode: 'parallel-segment' | 'perpendicular-segment', from: string, to: string, anchor: string, length: number) {
      return this.addDirectedStroke(mode, from, to, anchor, length)
    },
    addDirectedStroke(mode: DirectionMode, from: string, to: string, anchor: string, length: number, marks?:SegmentMarks, staged?: Project) {
      const base = staged ?? this.project
      const [a, b, start] = [from, to, anchor].map((id) => base.scene.entities[id])
      if (a?.type !== 'point' || b?.type !== 'point' || start?.type !== 'point' || a.available === false || b.available === false ||
        start.available === false || !directedUnit(a.at, b.at, mode) || !Number.isFinite(length) || Math.abs(length) <= 1e-8) return null
      const type = directionIsLine(mode) ? 'line' : 'segment'
      const id = `${type}-${crypto.randomUUID()}`
      const tip = `point-${crypto.randomUUID()}`
      const { role, style } = this.strokePaint
      const operation: Operation = {
        id: `op-${crypto.randomUUID()}`, type: mode, inputs: [from, to, anchor], params: { length },
        outputs: [{ id: tip, type: 'point', role: 'aux', visible: false }, { id, type, role, style, marks }],
      }
      const stroke: Entity = { type, from: anchor, to: tip, role, style, marks }
      const project = {
        ...base,
        scene: { entities: { ...base.scene.entities, [id]: stroke } },
        operations: [...base.operations, operation],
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
    setReferenceLabels(ids: readonly string[], mode: LabelMode) {
      const current=this.project.scene.entities
      const labels=Object.values(current).flatMap(entity=>typeof entity.label==='string'?[entity.label]:[])
      const changes=new Map<string, {label:string; showPoint?:boolean}>()
      for (const id of new Set(ids)) {
        const entity=current[id]
        if (!entity || entity.visible===false || !this.canDeleteEntity(id) ||
          (entity.type!=='point'&&entity.type!=='d-point'&&entity.type!=='d-plane')) continue
        if (labelModeFor(entity.label)===mode && entity.label!==undefined) continue
        const label=nextSequenceLabel(labels,mode)
        labels.push(label)
        changes.set(id,entity.type==='point'&&!label?{label,showPoint:true}:{label})
      }
      if (!changes.size) return
      const entities={...current}
      for (const [id,presentation] of changes) entities[id]={...entities[id],...presentation}
      const operations=this.project.operations.map(operation=>operation.outputs.some(output=>changes.has(output.id))
        ? {...operation,outputs:operation.outputs.map(output=>({...output,...changes.get(output.id)}))}
        : operation)
      this.commit({...this.project,scene:{entities},operations})
    },
    translateEntity(id: string, delta: Coordinates) {
      const result = translatedProject(this.project, id, delta)
      if (result) this.commit(result)
    },
    transformEntity(id:string,axis:'x'|'y'|'z',distance:number,degrees:number) {
      const result=this.project.canvas.base==='ground-line'
        ?spatiallyTransformedProject(this.project,id,axis,distance,degrees)
        :translatedProject(this.project,id,[axis==='x'?distance:0,axis==='y'?distance:0],axis==='z'?degrees*Math.PI/180:0)
      if(result)this.commit(result)
      return !!result
    },
    hasFreeDraftOperations() {
      if (this.project.exerciseId === FREE_DRAFT_ID) return this.project.operations.length > 0
      const saved = drawingStorage.getItem(projectStorageKey({ exerciseId: FREE_DRAFT_ID }))
      if (!saved) return false
      const parsed = ProjectSchema.safeParse(JSON.parse(saved))
      if (!parsed.success) throw new Error('No se pudo leer el borrador anterior del editor.')
      return parsed.data.operations.length > 0
    },
    setTool(tool: Tool) {
      this.tool = tool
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
      this.updatePresentation(id, { style:current.style?.widthProfile ? {...style,widthProfile:current.style.widthProfile} : style }, role)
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
    addPolyline(input:unknown, source?:Extract<Entity,{type:'polyline'}>) {
      const polyline=PolylineSchema.safeParse(input).data
      if(!polyline)return null
      const id='polyline-'+crypto.randomUUID()
      const op={...createOperation('polyline',[],id,'polyline'),params:{polyline}}
      if(!source)return this.addStroke(id,{type:'polyline',role:'result',polyline},op)
      const entity={...source,polyline}
      Object.assign(op.outputs[0],{style:entity.style,role:entity.role,layer:entity.layer})
      this.commit({...this.project,scene:{entities:{...this.project.scene.entities,[id]:entity}},operations:[...this.project.operations,op]})
      return id
    },
    joinPolyline(id:string) {
      const joined=collectPolyline(this.project,id)
      if(!joined)return null
      const {ids,polyline,source}=joined
      if(this.project.operations.some(op=>op.outputs.some(out=>ids.includes(out.id))&&op.outputs.length!==1))return null
      const key='polyline-'+crypto.randomUUID(), entity:Entity={type:'polyline',polyline,style:source.style,role:source.role,layer:source.layer}
      const entities={...this.project.scene.entities,[key]:entity}
      ids.forEach(old=>delete entities[old])
      const operations=this.project.operations.filter(op=>!op.outputs.some(output=>ids.includes(output.id)))
      operations.push({...createOperation('polyline',[],key,'polyline'),params:{polyline},outputs:[{...entity,id:key,role:entity.role==='data'?'result':entity.role}]})
      this.commit({...this.project,scene:{entities},operations})
      this.setSelection(key)
      return key
    },
    explodePolyline(id:string) {
      const source=this.project.scene.entities[id]
      if(source?.type!=='polyline'||!this.canDeleteEntity(id)||this.project.operations.some(op=>op.inputs.includes(id)))return false
      const exploded=explodeParts(source.polyline,source)
      const entities={...this.project.scene.entities,...exploded.entities}
      delete entities[id]
      const operations=this.project.operations.filter(op=>!op.outputs.some(out=>out.id===id))
      this.commit({...this.project,scene:{entities},operations:[...operations,...exploded.operations]})
      this.setSelection(exploded.ids[0])
      return true
    },
    addStroke(id: string, entity: Entity, operation: Operation, staged?: Project) {
      const base = staged ?? this.project
      const { role, style } = this.strokePaint
      const stored = { ...operation, outputs: operation.outputs.map((output) => ({ ...output, role, ...(style ? { style } : {}) })) }
      this.commit({
        ...base,
        scene: { ...base.scene, entities: { ...base.scene.entities, [id]: { ...entity, role, ...(style ? { style } : {}) } } },
        operations: [...base.operations, stored],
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
      if (imported.exerciseId !== this.project.exerciseId || (imported.exerciseId && imported.canvas.base !== this.project.canvas.base)) {
        throw new Error('Abre el ejercicio al que pertenece este proyecto antes de importarlo.')
      }
      if (imported.operations.some(({ outputs }) => outputs.some(({ id }) => Object.hasOwn(this.baseEntities, id)))) {
        throw new Error('Una operación importada sobrescribe un dato del enunciado.')
      }
      const entities = { ...imported.scene.entities, ...cloneEntities(this.baseEntities) }
      const project = { ...imported, scene: { ...imported.scene, entities } }
      this.commit({ ...project, scene: { ...project.scene, entities: resolveDerivedPoints(project) } })
      this.selectedId = null
    },
    addPoint(at: Coordinates, named: boolean | LabelMode = true): string {
      const id = `point-${crypto.randomUUID()}`
      const label=nextSequenceLabel(this.points.map(([,point])=>point.label), typeof named==='string'?named:named?'upper':'none')
      const presentation = named==='none' ? {showPoint:true} : {}
      const entities = {
        ...this.project.scene.entities,
        [id]: { ...createPointEntity(id, label, at, 'result'), ...presentation },
      }
      const operation = createOperation('create-point', [], id, 'point', label, at)
      Object.assign(operation.outputs[0],presentation)
      this.commit({
        ...this.project,
        scene: { entities },
        operations: [...this.project.operations, operation],
      })
      return id
    },
    addMidpoint(firstId: string, secondId: string, mode:LabelMode='upper', staged?: Project): string {
      const base = staged ?? this.project
      const first = base.scene.entities[firstId]
      const second = base.scene.entities[secondId]
      if (first?.type !== 'point' || second?.type !== 'point') {
        throw new Error('A midpoint requires two point entities')
      }
      if (firstId === secondId) {
        throw new Error('A midpoint requires two distinct points')
      }

      const id = `point-${crypto.randomUUID()}`
      const label = nextSequenceLabel(getPointEntities(base).map(([,point])=>point.label),mode)
      const presentation = mode==='none' ? {showPoint:true} : {}
      const entities = {
        ...base.scene.entities,
        [id]: { ...createPointEntity(id, label, midpoint(first.at, second.at), 'result'), ...presentation },
      }
      const operation = createOperation('midpoint', [firstId, secondId], id, 'point', label)
      Object.assign(operation.outputs[0],presentation)
      this.commit({
        ...base,
        scene: { entities },
        operations: [...base.operations, operation],
      })
      return id
    },
    addSegment(from: string, to: string, marks?:SegmentMarks, staged?: Project) {
      const id = `segment-${crypto.randomUUID()}`
      const operation = createOperation('segment', [from, to], id, 'segment')
      operation.outputs[0].marks = marks
      return this.addStroke(id, { ...createSegmentEntity(from, to, 'result'), marks }, operation, staged)
    },
    addLine(from: string, to: string, labelMode?: LabelMode) {
      return this.addLinearEntity('line', from, to, labelMode)
    },
    addRay(from: string, to: string, labelMode?: LabelMode) {
      return this.addLinearEntity('ray', from, to, labelMode)
    },
    addLinearEntity(type: 'line' | 'ray', from: string, to: string, labelMode?: LabelMode, staged?: Project) {
      const base = staged ?? this.project
      const start = base.scene.entities[from]
      const through = base.scene.entities[to]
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
      if (labelMode !== undefined) {
        entity.marks = { labelMode }
        operation.outputs[0].marks = entity.marks
      }
      return this.addStroke(id, entity, operation, base)
    },
    addCircle(centerId: string, throughId: string, staged?: Project) {
      const base = staged ?? this.project
      const center = base.scene.entities[centerId]
      const through = base.scene.entities[throughId]
      if (center?.type !== 'point' || through?.type !== 'point') {
        throw new Error('A circle requires two point entities')
      }
      if (centerId === throughId || (center.at[0] === through.at[0] && center.at[1] === through.at[1])) {
        throw new Error('A circle requires a positive radius')
      }

      const id = `circle-${crypto.randomUUID()}`
      const operation = createOperation('circle', [centerId, throughId], id, 'circle')
      return this.addStroke(id, createCircleEntity(centerId, throughId, 'result'), operation, base)
    },
    addCircleIntersection(firstId: string, secondId: string, branch: number, mode:LabelMode='upper'): string | null {
      const position = circleIntersection(this.project, firstId, secondId, branch)
      if (!position) return null
      const id = `point-${crypto.randomUUID()}`
      const label = nextSequenceLabel(this.points.map(([,point])=>point.label),mode)
      const operation = { ...createOperation('intersect', [firstId, secondId], id, 'point', label), branch }
      const presentation = mode==='none' ? {showPoint:true} : {}
      Object.assign(operation.outputs[0],presentation)
      this.commit({
        ...this.project,
        scene: { entities: { ...this.project.scene.entities, [id]: { ...createPointEntity(id, label, position, 'result'), ...presentation } } },
        operations: [...this.project.operations, operation],
      })
      return id
    },
    addArc(center: string, from: string, to: string, ccw: boolean, settings?: ArcSettings, staged?: Project) {
      const base = staged ?? this.project
      const points = [center, from, to].map((id) => base.scene.entities[id])
      const [a, b, c] = points
      if (a?.type !== 'point' || b?.type !== 'point' || c?.type !== 'point' ||
        (settings && !ArcSettingsSchema.safeParse(settings).success) || !circularArc(a.at, b.at, c.at, ccw, settings)) return null
      const id = `arc-${crypto.randomUUID()}`
      const operation = { ...createOperation('arc', [center, from, to], id, 'arc'), params: { ccw, arc:settings } }
      return this.addStroke(id, { type: 'arc', role: 'result', center, from, to, ccw, arc:settings }, operation, base)
    },
    stageDrawingPoints(anchors: DrawingAnchor[], mode: LabelMode, showPoints = mode==='none') {
      const entities={ ...this.project.scene.entities }
      const operations=[...this.project.operations]
      const labels=this.points.map(([,point])=>point.label)
      const ids=anchors.map(({at,id})=>{
        if(id&&entities[id]?.type==='point')return id
        const key=`point-${crypto.randomUUID()}`
        const label=nextSequenceLabel(labels,mode)
        labels.push(label)
        const presentation = { showPoint:showPoints, constructionAnchor:true }
        entities[key]={...createPointEntity(key,label,at,'result'),...presentation}
        const operation=createOperation('create-point',[],key,'point',label,at)
        Object.assign(operation.outputs[0],presentation)
        operations.push(operation)
        return key
      })
      return { ids, project: {...this.project,scene:{entities},operations} }
    },
    drawCompassArc(anchors: { at: Coordinates; id?: string }[], ccw: boolean, settings: ArcSettings, mode: LabelMode) {
      if(anchors.length!==3)return null
      const {ids:[center,from,to],project}=this.stageDrawingPoints(anchors,mode)
      return this.addArc(center,from,to,ccw,settings,project)
    },
    drawPolarSegment(origin: { at: Coordinates; id?: string }, end: Coordinates, marks: SegmentMarks) {
      if (!end.every(Number.isFinite) || Math.hypot(end[0]-origin.at[0],end[1]-origin.at[1]) < 1e-8) return null
      const {ids:[from,to],project}=this.stageDrawingPoints([origin,{at:end}],'none',false)
      return this.addSegment(from, to, marks, project)
    },
    addCircleWithRadius(center:string,radius:number,staged?:Project) {
      const base = staged ?? this.project
      if(base.scene.entities[center]?.type!=='point'||!Number.isFinite(radius)||radius<=0) return null
      const id=`circle-${crypto.randomUUID()}`
      return this.addStroke(id,{type:'circle',center,radius,role:'result'},
        {...createOperation('circle',[center],id,'circle'),params:{radius}},base)
    },
    drawCircle(center: DrawingAnchor, radius: number, mode: LabelMode, through?: string) {
      if (!Number.isFinite(radius) || radius <= 1e-8) return null
      const { ids:[id],project } = this.stageDrawingPoints([center], mode)
      return through ? this.addCircle(id,through,project) : this.addCircleWithRadius(id,radius,project)
    },
    drawBetween(tool: 'midpoint'|'segment'|'line'|'ray', start: DrawingAnchor, end: DrawingAnchor, mode: LabelMode, marks: SegmentMarks) {
      if (Math.hypot(end.at[0]-start.at[0],end.at[1]-start.at[1])<1e-8) return null
      const { ids:[from,to],project } = this.stageDrawingPoints([start,end],tool==='midpoint'?mode:'none',tool!=='segment'&&(tool!=='midpoint'||mode==='none'))
      if (tool==='midpoint') return this.addMidpoint(from,to,mode,project)
      if (tool==='segment') return this.addSegment(from,to,marks,project)
      return this.addLinearEntity(tool,from,to,mode,project)
    },
    editGeometry(id:string, candidate:Entity, reference?:{from:string;to:string;anchor:string;length:number}, pointLabel?:string) {
      if(!canDeleteEntity(this.project,id)) return false
      const current=this.project.scene.entities[id]
      const parsed=EntitySchema.safeParse(candidate)
      if(!parsed.success||parsed.data.type!==current.type) return false
      let entity=parsed.data
      const operation=this.project.operations.find(op=>op.outputs.some(output=>output.id===id))
      if(!operation) return false
      const point=(key:string)=>{
        const item=this.project.scene.entities[key]
        return item?.type==='point'&&item.available!==false?item.at:null
      }
      let changed={...operation}
      if(reference && isDirectionMode(operation.type) && (entity.type==='segment'||entity.type==='line')){
        const {from,to,anchor,length}=reference
        const a=point(from),b=point(to)
        if(!a||!b||!point(anchor)||!directedUnit(a,b,operation.type)||!Number.isFinite(length)||Math.abs(length)<=1e-8) return false
        entity={...entity,from:anchor,to:operation.outputs[0].id}
        changed={...operation,inputs:[from,to,anchor],params:{length}}
      }else if(entity.type==='point'||entity.type==='d-point'){
        const free=entity.type==='point'&&operation.type==='create-point'
        if(entity.type==='point'&&!free&&current.type==='point') entity={...entity,at:current.at}
        const label=pointLabel??entity.label
        changed={...operation,params:free&&entity.type==='point'?{at:entity.at}:entity.type==='d-point'?{coords:entity.coords}:operation.params,
          outputs:operation.outputs.map(output=>output.id===id?{...output,label}:output)}
      }else if(entity.type==='label') changed={...operation,params:{at:entity.at,text:entity.text}}
      else if(entity.type==='conic') changed={...operation,params:entity.curve}
      else if(entity.type==='polygon') changed={...operation,params:{polygon:entity.polygon}}
      else if(entity.type==='polyline') changed={...operation,params:{polyline:entity.polyline}}
      else if(entity.type==='closed-curve'){
        if(!enclosesArea(entity.vertices))return false
        changed={...operation,params:{vertices:entity.vertices,handles:entity.handles,weights:entity.weights}}
      }
      else if(entity.type==='circle'){
        if(typeof entity.radius!=='number'||!point(entity.center)) return false
        changed={...operation,inputs:[entity.center],params:{radius:entity.radius}}
      }else if(entity.type==='arc'){
        const a=point(entity.center),b=point(entity.from),c=point(entity.to)
        if(!a||!b||!c||!circularArc(a,b,c,entity.ccw,entity.arc)) return false
        changed={...operation,inputs:[entity.center,entity.from,entity.to],params:{ccw:entity.ccw,arc:entity.arc}}
      }else if(entity.type==='segment'||entity.type==='line'||entity.type==='ray'){
        if(!point(entity.from)||!point(entity.to)||entity.from===entity.to) return false
        changed={...operation,inputs:[entity.from,entity.to]}
      }else return false
      const available=new Set(Object.keys(this.project.scene.entities))
      const operations=this.project.operations.map(op=>op===operation?changed:op)
      for(const op of operations) for(const output of op.outputs) available.delete(output.id)
      const ordered:Operation[]=[]
      while(operations.length){
        const index=operations.findIndex(op=>op.inputs.every(input=>available.has(input)))
        if(index<0) return false
        const [op]=operations.splice(index,1)
        op.outputs.forEach(output=>available.add(output.id))
        ordered.push(op)
      }
      const next={...this.project,operations:ordered,scene:{entities:{...this.project.scene.entities,[id]:entity}}}
      if(!projectHasValidReferences(next)) return false
      this.commit({...next,scene:{entities:resolveDerivedPoints(next)}})
      return true
    },
    addDihedralPoint(coords: SpatialCoordinates, mode:LabelMode='upper') {
      const id = `point-${crypto.randomUUID()}`
      const existing = new Set(Object.values(this.project.scene.entities).flatMap((entity) =>
        entity.type === 'd-point' ? [entity.label] : [],
      ))
      const label=nextSequenceLabel([...existing].filter((value):value is string=>typeof value==='string'),mode)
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
    addDihedralPlane(points: [string, string, string], mode?: LabelMode) {
      const [a, b, c] = points.map((id) => this.project.scene.entities[id])
      if (a?.type !== 'd-point' || b?.type !== 'd-point' || c?.type !== 'd-point' || !spatialPlane([a.coords, b.coords, c.coords])) return null
      const id = `plane-${crypto.randomUUID()}`
      const used = new Set(Object.values(this.project.scene.entities).flatMap((entity) => entity.type === 'd-plane' ? [entity.label] : []))
      let index = 1
      while (used.has(`α${index}`)) index++
      const label = mode ? nextSequenceLabel([...used].filter((value):value is string=>typeof value==='string'),mode) : `α${index}`
      const operation = createOperation('d-plane', points, id, 'd-plane', label)
      this.commit({
        ...this.project,
        scene: { ...this.project.scene, entities: { ...this.project.scene.entities, [id]: { type: 'd-plane', role: 'result', label, by: { points } } } },
        operations: [...this.project.operations, operation],
      })
      return id
    },
    addConic(input: unknown, replaceCircle?:string) {
      const curve = ConicSchema.safeParse(input)
      if (!curve.success) return null
      const id = `conic-${crypto.randomUUID()}`
      const operation = { ...createOperation('conic', [], id, 'conic'), params: curve.data }
      let base=this.project
      if(replaceCircle){
        const source=base.scene.entities[replaceCircle]
        if(source?.type!=='circle'||!this.canDeleteEntity(replaceCircle)||base.operations.some(op=>
          op.inputs.includes(replaceCircle)||(op.outputs.length!==1&&op.outputs.some(out=>out.id===replaceCircle))
        ))return null
        const entities={...base.scene.entities}
        delete entities[replaceCircle]
        base={...base,scene:{entities},operations:base.operations.filter(op=>!op.outputs.some(out=>out.id===replaceCircle))}
      }
      return this.addStroke(id, { type: 'conic', role: 'result', curve: curve.data }, operation,base)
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

      return this.deleteEntities([id])
    },
    deleteEntities(ids: string[]) {
      if (!ids.length || ids.some(id=>!canDeleteEntity(this.project,id))) return false
      const removedIds = new Set(ids)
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

      if ([...removedIds].some(id=>!canDeleteEntity(this.project,id))) return false
      const removedOperations = this.project.operations.filter(operation => operation.outputs.some(output => removedIds.has(output.id)))
      const survivingReferences = new Set(this.project.operations
        .filter(operation => !operation.outputs.some(output => removedIds.has(output.id)))
        .flatMap(operation => operation.inputs))
      // Imported geometry may reference a point without a recorded operation.
      for (const [entityId, entity] of Object.entries(this.project.scene.entities)) {
        if (removedIds.has(entityId)) continue
        if (entity.type === 'circle') {
          survivingReferences.add(entity.center)
          if (typeof entity.radius !== 'number') survivingReferences.add(entity.radius.through)
        } else if (entity.type === 'arc' || entity.type === 'segment' || entity.type === 'line' || entity.type === 'ray') {
          survivingReferences.add(entity.from)
          survivingReferences.add(entity.to)
          if (entity.type === 'arc') survivingReferences.add(entity.center)
        } else if (entity.type === 'technical') {
          entity.refs.forEach(ref => survivingReferences.add(ref))
        }
      }
      for (const point of removedOperations.flatMap(operation => operation.inputs)) {
        const anchor = this.project.scene.entities[point]
        if (anchor?.type === 'point' && anchor.constructionAnchor && !survivingReferences.has(point) && this.canDeleteEntity(point)) {
          removedIds.add(point)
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
      if (this.selectedId && removedIds.has(this.selectedId)) this.selectedId = null
      return true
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
    },
    loadExercise(exerciseId: string, title: string, initialEntities: Record<string, Entity>, canvas: Project['canvas'] = { base: 'cartesian' }, source?: Project, reload = false) {
      if (this.project.exerciseId === exerciseId && !reload) return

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
        const saved = reload ? null : drawingStorage.getItem(projectStorageKey(nextProject))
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
      if (exerciseId !== FREE_DRAFT_ID && !source) nextProject.canvas = {
        ...canvas, sheet:nextProject.canvas.sheet??canvas.sheet, background:nextProject.canvas.background??canvas.background,
      }
      this.project = nextProject
      this.tool = 'select'
      this.gridVisible = !!nextProject.canvas.grid || nextProject.canvas.base === 'cartesian'
      this.snapToGrid = nextProject.canvas.grid?.snap ?? nextProject.canvas.base === 'cartesian'
      this.undoStack = []
      this.redoStack = []
      this.selectedId = null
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
    },
    redo() {
      const next = this.redoStack.pop()
      if (!next) return
      this.undoStack.push(cloneProject(this.project))
      this.project = next
      this.persist()
      this.selectedId = null
    },
    persist() {
      try {
        drawingStorage.setItem(projectStorageKey(this.project), JSON.stringify(this.project))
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
