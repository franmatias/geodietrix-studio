import { polylineGeometry } from './polyline'
import { loosePart } from './polyline-project'
import { getExerciseSolutionState, type Exercise } from './exercise'
import { circularArc, clipStraightEntity, type GeometryBounds } from './geometry'
import { polygonPath, polygonVertices } from './polygon'
import { getCircleRadius, linearAnnotation, segmentLabelMaps, type Coordinates, type Entity, type Project } from './project'
import { drawingBounds, initialCamera } from './viewport'
import { conicPath, ellipsePath, sampleConic } from './conic'
import { sampleSpiral } from './spiral'
import { closedCurvePath, endpointHasLabel, type SegmentMarks } from './annotations'
import { projectDihedralPoint, profileOrigin } from './dihedral'
import { planeTrace, resolvePlane } from './dihedral-plane'
import { orthoProject, projectShapes } from './piece-projection'
import { defaultDimensions, type Placement } from './piece-workbench'
import { initialSolidOrbit, solidCamera, isometricDrawing, orthographicDrawing, solidSurface, type Cell, type Section } from './solid'
import { resolveTechnical, technicalProjections, linePath as technicalPath } from './technical-scene'

export type PrintStroke = { path: string; tone?: 'guide' | 'axis' | 'point'; dash?: string; width?: number; fill?: string; opacity?: number; color?: string; hatch?: { angle:number; spacing:number } }
export type PrintLabel = { at: Coordinates; text: string; side?: 'left' | 'middle'; rotate?: number }
export type PrintDrawing = { bounds: GeometryBounds; strokes: PrintStroke[]; labels: PrintLabel[]; title?: string }
type View = NonNullable<Exercise['statement']['views']>[number]
const numeric = new Intl.NumberFormat('es', { maximumFractionDigits: 2 })
const p = ([x,y]: Coordinates): Coordinates => [x,-y]
const svg = (point: Coordinates) => point.join(' ')
const linePath = (a: Coordinates, b: Coordinates) => `M${svg(a)}L${svg(b)}`
const line = (a: Coordinates, b: Coordinates, tone?: PrintStroke['tone']): PrintStroke => ({ path:linePath(a,b),tone })
const circle = ([x,y]: Coordinates, r: number) => `M${x+r} ${y}a${r} ${r} 0 1 1 ${-2*r} 0a${r} ${r} 0 1 1 ${2*r} 0Z`
const pathPolygon = (points: string) => `M${points.replaceAll(' ','L')}Z`
const toPoints = (polygon: string) => polygon.split(' ').map((point):Coordinates=>{
  const [x,y]=point.split(',').map(Number)
  return [x,y]
})
const formatView = { front: 'Alzado', top: 'Planta', left: 'Perfil izquierdo' } as const

function boundsOf(points: Coordinates[], padding = 3): GeometryBounds {
  const xs = points.map(p => p[0]), ys = points.map(p => p[1])
  return { minX: Math.min(...xs, 0) - padding, maxX: Math.max(...xs, 1) + padding,
    minY: Math.min(...ys, 0) - padding, maxY: Math.max(...ys, 1) + padding }
}

function dimensions(a: Coordinates, b: Coordinates, marks: SegmentMarks, size: number, labels: PrintLabel[], strokes: PrintStroke[], letters?:[string,string]) {
  const dx=b[0]-a[0], dy=b[1]-a[1], length=Math.hypot(dx,dy)
  if(!length) return
  const ux=dx/length, uy=dy/length
  const arrow=Math.min(size*2.35,length*.3), half=arrow*.25
  for(const [kind, side, tip] of [[marks.from,1,a],[marks.to,-1,b]] as const) {
    if(endpointHasLabel(marks,side===1?'from':'to')){
      labels.push({at:[tip[0]+size,tip[1]-size],text:side===1?(letters?.[0]??'A'):(letters?.[1]??'B')})
    }
    if(!kind||kind==='letter') continue
    const root: Coordinates=[tip[0]+side*ux*arrow,tip[1]+side*uy*arrow]
    const left: Coordinates=[root[0]-uy*half,root[1]+ux*half], right: Coordinates=[root[0]+uy*half,root[1]-ux*half]
    if(kind==='ring'){
      strokes.push({path:circle(tip,half),width:.22})
    }else if(kind==='dot'){
      strokes.push({path:circle(tip,half),fill:'#171a1b',width:0})
    }else if(kind==='tick'){
      strokes.push(line([tip[0]-(ux+uy)*half,tip[1]+(ux-uy)*half],[tip[0]+(ux+uy)*half,tip[1]-(ux-uy)*half],'guide'))
    }else if(kind==='diamond'){
      const joint: Coordinates=[(root[0]+tip[0])/2,(root[1]+tip[1])/2]
      strokes.push({path:`M${svg(tip)}L${joint[0]-uy*half} ${joint[1]+ux*half}L${svg(root)}L${joint[0]+uy*half} ${joint[1]-ux*half}Z`,fill:'#171a1b',width:0})
    }else{
      strokes.push({path:`M${svg(left)}L${svg(tip)}L${svg(right)}${kind==='open-arrow'?'':'Z'}`,width:.22,
        fill:kind==='open-arrow'?undefined:'#171a1b'})
    }
  }
  if(marks.from==='dimension'||marks.to==='dimension'){
    const angle=Math.atan2(dy,dx)*180/Math.PI
    labels.push({at:[(a[0]+b[0])/2+uy*size,(a[1]+b[1])/2-ux*size],text:numeric.format(length),side:'middle',
      rotate:angle>90?angle-180:angle<-90?angle+180:angle})
  }
}

export function orthographicSheets(views: View[]): PrintDrawing[] {
  const drawings=views.map(view=>{
    const strokes=view.edges.map(({from,to,hidden}):PrintStroke=>({path:linePath(from,to),
      tone:hidden?'guide':undefined,dash:hidden?'1.55 .95':undefined}))
    const labels:PrintLabel[]=[]
    const points:Coordinates[]=views.flatMap(item=>item.edges.flatMap(edge=>[edge.from,edge.to]))
    for (const {from,to,offset} of view.dimensions) {
      const horizontal=from[1]===to[1]
      const translate=([x,y]:Coordinates):Coordinates=>horizontal?[x,y+offset]:[x+offset,y]
      const a=translate(from), b=translate(to)
      strokes.push(line(from,a,'guide'),line(to,b,'guide'),line(a,b,'guide'))
      dimensions(a,b,{from:'dimension',to:'dimension'},1,labels,strokes)
      points.push(a,b)
    }
    return { title: formatView[view.kind], bounds:boundsOf(points,5),strokes,labels }
  })
  const bounds={
    minX:Math.min(...drawings.map(d=>d.bounds.minX)),maxX:Math.max(...drawings.map(d=>d.bounds.maxX)),
    minY:Math.min(...drawings.map(d=>d.bounds.minY)),maxY:Math.max(...drawings.map(d=>d.bounds.maxY)),
  }
  return drawings.map(d=>({...d,bounds}))
}

function frameFor(project:Project, profile:boolean):GeometryBounds {
  const [x,y]=initialCamera(project.canvas).center
  const scene=drawingBounds(project,profile)
  const b=scene??{minX:x-30,maxX:x+30,minY:y-20,maxY:y+20}
  const width=Math.max(22,b.maxX-b.minX),height=Math.max(22,b.maxY-b.minY)
  const cx=b.minX/2+b.maxX/2,cy=b.minY/2+b.maxY/2
  return {minX:cx-width*.57,maxX:cx+width*.57,minY:cy-height*.58,maxY:cy+height*.58}
}

export function projectSheet(project: Project, commonBounds: GeometryBounds, profile:boolean, scale:number):PrintDrawing {
  const b=commonBounds, strokes: PrintStroke[]=[], labels: PrintLabel[]=[]
  const endLabels=segmentLabelMaps(project.scene.entities)
  const annotations = new Map(Object.entries(project.scene.entities).flatMap(([id, entity]) => {
    const annotation = entity.visible !== false && linearAnnotation(entity, project.scene.entities, endLabels)
    return annotation ? [[id,annotation] as const] : []
  }))
  const managedLabels = new Set([...annotations.values()].flatMap(annotation => annotation.managedIds))
  const point=(id:string)=>{
    const e=project.scene.entities[id]
    return e?.type==='point'&&e.available!==false?e.at:undefined
  }
  function stroke(path:string,e:Entity,filled=false,fillOnly=false) {
    const style=e.style
    strokes.push({path,tone:e.role==='aux'?'guide':undefined,dash:style?.dash==='dashed'?'2 1.15':style?.dash==='dash-dot'?'4 1 .6 1':undefined,
      fill:filled&&style?.fill?style.fillColor??'#e4e6e5':undefined,width:fillOnly?0:style?.widthMm??(style?.weight==='thick'?.5:undefined),
      opacity:style?.opacity,color:style?.color,hatch:filled&&style?.fill?style.hatch:undefined})
  }
  function mark(at: Coordinates,text:string) {
    strokes.push({path:circle(at,scale*.54),tone:'point'})
    labels.push({at:[at[0]+1.2*scale,at[1]-scale],text})
  }
  const setup=project.canvas
  const axes=setup.axes?.show??setup.base!=='blank'
  if(axes&&b.minY<=0&&b.maxY>=0) {
    strokes.push(line([b.minX,0],[b.maxX,0],'axis'))
    if(setup.axes?.labels!==false) labels.push({at:[b.maxX-6*scale,-1.7*scale],text:setup.base==='ground-line'?'LT':'x'})
  }
  if(axes&&setup.base==='cartesian'&&b.minX<=0&&b.maxX>=0) {
    strokes.push(line([0,-b.maxY],[0,-b.minY],'axis'))
    if(setup.axes?.labels!==false) labels.push({at:[1.4*scale,-b.maxY+3.5*scale],text:'y'})
  }
  if(profile) strokes.push(line([profileOrigin,-b.maxY],[profileOrigin,-b.minY],'axis'))
  for(const [id,e] of Object.entries(project.scene.entities)) {
    if(e.visible===false) continue
    if(e.style?.widthProfile){
      const part=loosePart(project,id)
      if(part)for(const path of polylineGeometry({vertices:[part.a,part.b],edges:[part.edge],closed:false},p,true).widths)
        strokes.push({path,fill:e.style.color??'#111',color:e.style.color,opacity:e.style.opacity,width:0})
    }
    if(e.type==='point') {
      if(e.available!==false&&(e.label||e.showPoint||e.role==='data')) mark(p(e.at),managedLabels.has(id)?'':e.label)
    } else if(e.type==='label') {
      labels.push({at:p(e.at),text:e.text})
    } else if(e.type==='d-point') {
      const {elevation,plan,profile:side}=projectDihedralPoint(e.coords)
      strokes.push(line(p(elevation),p(plan),'guide'))
      mark(p(elevation),e.label?`${e.label}′`:''); mark(p(plan),e.label??'')
      if(profile) mark([profileOrigin+side[0],-side[1]],e.label?`${e.label}″`:'')
    } else if(e.type==='d-plane') {
      const plane=resolvePlane(e,project.scene.entities)
      if(!plane) continue
      for(const type of profile?['elevation','plan','profile'] as const:['elevation','plan'] as const) {
        const bounds=type==='profile'?{...b,minX:Math.max(b.minX,profileOrigin-62),maxX:Math.min(b.maxX,profileOrigin+62)}
          :profile?{...b,maxX:Math.min(b.maxX,profileOrigin-63)}:b
        if(bounds.minX>=bounds.maxX) continue
        const segment=planeTrace(plane,type,bounds)
        if(!segment) continue
        const [a,z]=segment.map(p)
        strokes.push({...line(a,z,'guide'),dash:'4 1 .6 1'})
        if(e.label!=='') labels.push({at:[a[0]*.35+z[0]*.65,a[1]*.35+z[1]*.65-scale],text:(type==='elevation'?'v':type==='plan'?'h':'p')+(e.label??'α')})
      }
    } else if(e.type==='polyline') {
      const geometry=polylineGeometry(e.polyline,p,true)
      if(!geometry.widths.length)stroke(geometry.path,e,e.polyline.closed)
      else {
        if(e.polyline.closed&&e.style?.fill)stroke(geometry.path,e,true,true)
        if(geometry.bare)stroke(geometry.bare,e)
      }
      for(const path of geometry.widths)strokes.push({path,fill:e.style?.color??'#111',color:e.style?.color,opacity:e.style?.opacity,width:0})
    } else if(e.type==='polygon') {
      stroke(polygonPath(polygonVertices(e.polygon).map(p)),e,true)
    } else if(e.type==='conic'||e.type==='spiral'||e.type==='closed-curve') {
      const path=e.type==='closed-curve'?closedCurvePath(e.vertices.map(p),e.handles?.map(handle=>handle?p(handle):null),e.weights):e.type==='conic'
        ?e.curve.kind==='ellipse'?ellipsePath(e.curve,p,true):conicPath(sampleConic(e.curve).map(branch=>branch.map(p)),false):conicPath([sampleSpiral(e.curve).map(p)],false)
      stroke(path,e,e.type==='closed-curve'||(e.type==='conic'&&e.curve.kind==='ellipse'))
    } else if(e.type==='technical') {
      const drawing=resolveTechnical(e,project.scene.entities)
      if(!drawing) continue
      drawing.paths?.forEach(path=>stroke(technicalPath(path.map(p)),e))
      drawing.auxiliary?.forEach(path=>stroke(technicalPath(path.map(p)),{...e,style:{...e.style,weight:'thin',widthMm:.2}}))
      drawing.foldLines?.forEach(path=>stroke(technicalPath(path.map(p)),{...e,style:{...e.style,dash:'dashed',weight:'thin',widthMm:.2}}))
      drawing.labels?.forEach(label=>labels.push({at:p(label.at),text:label.text}))
      const projection=technicalProjections(drawing,profile)
      projection.spatial.forEach(span=>stroke(technicalPath(span.points.map(p)),span.hidden?{...e,style:{...e.style,dash:'dashed'}}:e))
      projection.labels.forEach(label=>mark(p(label.at),label.text))
    } else if(e.type==='circle') {
      const c=point(e.center),r=getCircleRadius(project,e)
      if(c&&r) stroke(circle(p(c),r),e,true)
    } else {
      const a=point(e.from),z=point(e.to)
      if(!a||!z) continue
      const tapered=e.style?.widthProfile&&(e.style.widthProfile.startWidth||e.style.widthProfile.endWidth)
      if(e.type==='arc'){
        const center=point(e.center), arc=center&&circularArc(center,a,z,e.ccw,e.arc)
        if(arc&&!tapered) {
          const end=arc.angle+arc.sweep
          const terminal:Coordinates=[center[0]+arc.radius*Math.cos(end),center[1]+arc.radius*Math.sin(end)]
          stroke(`M${svg(p(arc.start))}A${arc.radius} ${arc.radius} 0 ${Number(Math.abs(arc.sweep)>Math.PI)} ${Number(arc.sweep<0)} ${svg(p(terminal))}`,e)
        }
      } else {
        const segment=e.type==='segment'?[a,z] as const:clipStraightEntity(a,z,b,e.type)
        if(!segment) continue
        const [u,v]=segment.map(p)
        if(!tapered)stroke(linePath(u,v),e)
        const annotation=annotations.get(id)
        if(annotation?.displayed){
          const [start,end]=annotation.ends.map(p)
          dimensions(start,end,annotation.marks,scale,labels,strokes,annotation.labels)
        }
      }
    }
  }
  return {bounds:{minX:b.minX,maxX:b.maxX,minY:-b.maxY,maxY:-b.minY},strokes,labels:labels.filter(label=>label.text)}
}

export function exercisePrintProject(exercise:Exercise, solved:boolean) {
  const solution=exercise.solutions.find(s=>s.kind==='correct')!
  const project=getExerciseSolutionState(exercise,solved?solution.steps.length:0,solution.id)
  const profile=project.canvas.base==='ground-line'&&solved
  return {project,profile,bounds:frameFor(project,profile)}
}

export function solidSheets(model: Cell[], section:Section|null, solved:boolean, shapes:Placement[]=[]):PrintDrawing[] {
  const surface=solidSurface(model,solved?section:null)
  const views=(['front','left','top'] as const).map(view=>{
    const drawing=orthographicDrawing(surface,view)
    const strokes=drawing.faces.filter(face=>face.cap).map((face):PrintStroke=>({path:pathPolygon(face.polygon),fill:'hatch',width:0}))
    strokes.push(...drawing.lines.map(({a,b,hidden}):PrintStroke=>({path:linePath(a,b),tone:hidden?'guide':undefined,dash:hidden?'1.55 .85':undefined})))
    const points:Coordinates[]=drawing.lines.flatMap(({a,b})=>[a,b])
    const projection=orthoProject(view,defaultDimensions)
    for(const shape of projectShapes(shapes,projection.project,projection.depth,view)){
      strokes.push({path:pathPolygon(shape.polygon),fill:'#fff',width:0},{path:shape.path!,width:.44})
      points.push(...toPoints(shape.polygon))
    }
    return {title:formatView[view],bounds:boundsOf(points,.5),strokes,labels:[]}
  })
  const bounds={minX:Math.min(...views.map(v=>v.bounds.minX)),maxX:Math.max(...views.map(v=>v.bounds.maxX)),
    minY:Math.min(...views.map(v=>v.bounds.minY)),maxY:Math.max(...views.map(v=>v.bounds.maxY))}
  views.forEach(view=>{view.bounds=bounds})
  if(!solved) return views
  const faces=isometricDrawing(surface)
  const camera=solidCamera(initialSolidOrbit)
  const surfaces=faces.map(face=>({depth:face.corners.reduce((sum,p)=>sum+camera.depth(p)/4,0),
    polygon:face.polygon,strokes:[{path:pathPolygon(face.polygon),fill:face.cap?'hatch':'#edf0ef',width:0},{path:face.outline,width:.35}]}))
  for(const shape of projectShapes(shapes.map(s=>({...s,color:'#efefef'})),camera.point,camera.depth)){
    surfaces.push({depth:shape.depth,polygon:shape.polygon,strokes:[{path:pathPolygon(shape.polygon),fill:shape.color,width:0}]})
  }
  surfaces.sort((a,b)=>a.depth-b.depth)
  return [...views,{title:section?'Isométrica seccionada':'Isométrica',bounds:boundsOf(surfaces.flatMap(face=>toPoints(face.polygon)),.5),strokes:surfaces.flatMap(s=>s.strokes),labels:[]}]
}
