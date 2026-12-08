import { z } from 'zod'
import type { Coordinates as P2, SpatialCoordinates as P3 } from './project'
import { convexSolid, projectSolid, sectionSolid, solidPerspectives, sphereMesh } from './technical-solid'
import type { CurvedSurface } from './curved-section'
import { intersectCircles } from './geometry'

type ToolSpec = { label: string; refs: readonly string[]; numbers: readonly (readonly [string, number])[]; spatial?: true; point?: true; polygon?: true; solid?: true }
export const technicalTools = {
  bisector: { label: 'Mediatriz', refs: ['Extremo A','Extremo B'], numbers: [] },
  angleBisector: { label: 'Bisectriz', refs: ['A','Vértice','B'], numbers: [] },
  divide: {label:'Dividir segmento',refs:['Extremo A','Extremo B'],numbers:[['Partes',4]]},
  golden: {label:'Sección áurea de un segmento',refs:['Extremo A','Extremo B'],numbers:[]},
  rectify: {label:'Rectificar una circunferencia mediante su longitud',refs:['Centro','Punto en la circunferencia','Origen del segmento','Dirección'],numbers:[]},
  rectifyArc: {label:'Rectificar un arco circular',refs:['Centro','Punto en la circunferencia','Origen del segmento','Dirección'],numbers:[['Amplitud (°)',90]]},
  regular: {label:'Polígono regular por el lado',refs:['A','B'],numbers:[['Lados',6]]},
  length: {label:'Transportar una distancia',refs:['A de referencia','B de referencia','Origen','Dirección'],numbers:[]},
  equal: {label:'Segmento de longitud exacta',refs:['Origen','Dirección'],numbers:[['Longitud (mm)',30]]},
  angle: {label:'Ángulo de valor exacto',refs:['Origen','Dirección'],numbers:[['Ángulo (°)',45],['Longitud (mm)',30]]},
  copyAngle: {label:'Copiar un ángulo',refs:['A','Vértice original','B','Nuevo vértice','Nueva dirección'],numbers:[['Longitud (mm)',30]]},
  translate: {label:'Traslación',refs:['Vértice A','Vértice B','Vértice C','Inicio del vector','Fin del vector'],numbers:[]},
  rotate: {label:'Giro',refs:['Vértice A','Vértice B','Vértice C','Centro'],numbers:[['Ángulo (°)',45]]},
  reflect: {label:'Simetría axial',refs:['Vértice A','Vértice B','Vértice C','Punto del eje','Otro punto del eje'],numbers:[]},
  central: {label:'Simetría central',refs:['Vértice A','Vértice B','Vértice C','Centro'],numbers:[]},
  similarity: {label:'Semejanza directa de un triángulo',refs:['Vértice A','Vértice B','Vértice C','Centro'],numbers:[['Razón',1.5],['Giro (°)',30]]},
  scale: {label:'Homotecia',refs:['Vértice A','Vértice B','Vértice C','Centro'],numbers:[['Razón',1.5]]},
  affinity: {label:'Afinidad ortogonal',refs:['Vértice A','Vértice B','Vértice C','Punto del eje','Otro punto del eje'],numbers:[['Razón perpendicular',.5]]},
  tangent: {label:'Tangentes desde un punto',refs:['Punto exterior','Centro','Punto de la circunferencia'],numbers:[]},
  commonTangents: {label:'Tangentes comunes a dos circunferencias',refs:['Centro A','Punto de A','Centro B','Punto de B'],numbers:[]},
  fillet: {label:'Enlace entre dos rectas concurrentes',refs:['Punto de la primera recta','Vértice','Punto de la segunda recta'],numbers:[['Radio (mm)',12]]},
  lineCircleFillet: {label:'Enlace tangente entre recta y circunferencia',refs:['Inicio de recta','Dirección de recta','Centro de circunferencia','Punto de radio'],numbers:[['Radio de enlace (mm)',12],['Lado de la recta',1],['Contacto con la circunferencia',1],['Rama',1]]},
  circleFillet: {label:'Enlace tangente entre dos circunferencias',refs:['Centro A','Punto de A','Centro B','Punto de B'],numbers:[['Radio de enlace (mm)',18],['Contacto con A',1],['Contacto con B',1],['Rama',1]]},
  oval: {label:'Óvalo de cuatro centros por sus ejes',refs:['Centro','Dirección del eje mayor'],numbers:[['Semieje mayor (mm)',30],['Semieje menor (mm)',18]]},
  ellipseIsometric: {label:'Óvalo isométrico de cuatro centros',refs:['Centro','Dirección del eje mayor'],numbers:[['Semieje mayor (mm)',25]]},
  ovoid: {label:'Ovoide de cuatro centros',refs:['Centro de la base','Dirección del eje de simetría'],numbers:[['Radio base (mm)',20]]},
  spiral: {label:'Espiral de Arquímedes',refs:['Centro','Dirección inicial'],numbers:[['Paso (mm)',9],['Vueltas',3]]},
  cycloid: {label:'Cicloide',refs:['Origen','Dirección de avance'],numbers:[['Radio (mm)',12],['Vueltas',2]]},
  involute: {label:'Evolvente de circunferencia',refs:['Centro','Punto inicial'],numbers:[['Vueltas',1]]},
  dimAngle: {label:'Cota angular',refs:['A','Vértice','B'],numbers:[['Radio de cota (mm)',15]]},
  dimLinear: {label:'Cota lineal con líneas de referencia',refs:['Inicio','Fin'],numbers:[['Separación (mm)',10]]},
  dimRadius: {label:'Cota de radio',refs:['Centro','Punto en la circunferencia'],numbers:[]},
  dimDiameter: {label:'Cota de diámetro',refs:['Centro','Punto en la circunferencia'],numbers:[]},
  coincidentPoint: {label:'Punto coincidente',refs:['Punto de referencia'],numbers:[],point:true},
  equalPoint: {label:'Extremo con longitud igual',refs:['Inicio de referencia','Fin de referencia','Nuevo origen','Dirección'],numbers:[],point:true},
  fixedAnglePoint: {label:'Extremo con ángulo fijo',refs:['Origen','Dirección base'],numbers:[['Ángulo (°)',45],['Distancia (mm)',30]],point:true},
  symmetricPoint: {label:'Punto simétrico respecto a un eje',refs:['Punto','Inicio del eje','Otro punto del eje'],numbers:[],point:true},
  tangentPoint: {label:'Punto de tangencia',refs:['Punto exterior','Centro','Punto de la circunferencia'],numbers:[['Lado (+1 o −1)',1]],point:true},
  dLine: {label:'Recta y trazas H/V',refs:['Punto A','Punto B'],numbers:[],spatial:true},
  dParallel: {label:'Paralela a una recta por un punto',refs:['Inicio de recta','Fin de recta','Punto exterior'],numbers:[],spatial:true},
  dPerpendicular: {label:'Perpendicular a una recta por un punto',refs:['Inicio de recta','Fin de recta','Punto exterior'],numbers:[],spatial:true},
  dPointDistance: {label:'Distancia de un punto a un plano',refs:['Punto a medir','Plano · A','Plano · B','Plano · C'],numbers:[],spatial:true},
  dPolygon: {label:'Polígono espacial convexo',refs:['Vértice A','Vértice B','Vértice C'],numbers:[],spatial:true,polygon:true},
  dIntersection: {label:'Intersección recta–plano',refs:['Punto de recta A','Punto de recta B','Punto de plano C','Punto de plano D','Punto de plano E'],numbers:[],spatial:true},
  dPlaneIntersection: {label:'Intersección de dos planos',refs:['Plano 1 · A','Plano 1 · B','Plano 1 · C','Plano 2 · D','Plano 2 · E','Plano 2 · F'],numbers:[],spatial:true},
  dLength: {label:'Verdadera magnitud de un segmento',refs:['Punto A','Punto B'],numbers:[],spatial:true},
  dFold: {label:'Abatir un triángulo sobre el plano horizontal',refs:['Punto de charnela A','Punto de charnela B','Vértice C'],numbers:[],spatial:true},
  dRotate: {label:'Giro alrededor de una recta',refs:['Punto a girar','Inicio del eje','Fin del eje'],numbers:[['Ángulo (°)',45]],spatial:true},
  dChange: {label:'Cambio de plano vertical',refs:['Punto a proyectar','Origen de la nueva LT','Otro punto de la nueva LT'],numbers:[],spatial:true},
  dPrism: {label:'Prisma de base triangular',refs:['Vértice A','Vértice B','Vértice C'],numbers:[['Altura normal (mm)',28]],spatial:true},
  dPolyPrism: {label:'Prisma de base poligonal convexa',refs:['Vértice A','Vértice B','Vértice C'],numbers:[['Altura normal (mm)',28]],spatial:true,polygon:true},
  dConvexHull: {label:'Poliedro convexo por puntos',refs:['Vértice A','Vértice B','Vértice C','Vértice D'],numbers:[],spatial:true,polygon:true},
  dPyramid: {label:'Pirámide triangular',refs:['Vértice A','Vértice B','Vértice C','Vértice superior'],numbers:[],spatial:true},
  dBox: {label:'Prisma rectangular',refs:['Esquina inicial','Esquina opuesta'],numbers:[],spatial:true},
  dCylinder: {label:'Cilindro',refs:['Centro de base','Centro superior'],numbers:[['Radio (mm)',18]],spatial:true},
  dCone: {label:'Cono',refs:['Centro de base','Vértice'],numbers:[['Radio (mm)',18]],spatial:true},
  dSphere: {label:'Esfera',refs:['Centro','Punto de la superficie'],numbers:[],spatial:true},
  dPlatonic: {label:'Poliedro regular',refs:['Centro','Punto para fijar el radio'],numbers:[['Poliedro',0]],spatial:true},
  dSection: {label:'Corte oblicuo y verdadera forma',refs:['Esquina inicial','Esquina opuesta','Punto de plano C','Punto de plano D','Punto de plano E'],numbers:[],spatial:true},
  dUnfold: {label:'Desarrollo de prisma triangular',refs:['Vértice A','Vértice B','Vértice C'],numbers:[['Altura normal (mm)',28]],spatial:true},
  iso: {label:'Perspectiva isométrica',refs:['Esquina inicial','Esquina opuesta'],numbers:[],spatial:true},
  dimetric: {label:'Perspectiva dimétrica',refs:['Esquina inicial','Esquina opuesta'],numbers:[],spatial:true},
  trimetric: {label:'Perspectiva trimétrica',refs:['Esquina inicial','Esquina opuesta'],numbers:[],spatial:true},
  cabinet: {label:'Perspectiva caballera',refs:['Esquina inicial','Esquina opuesta'],numbers:[['Ángulo de profundidad (°)',45],['Reducción',.5]],spatial:true},
  military: {label:'Perspectiva militar',refs:['Esquina inicial','Esquina opuesta'],numbers:[['Giro de planta (°)',30],['Reducción de altura',.7]],spatial:true},
  perspective: {label:'Perspectiva cónica oblicua',refs:['Esquina inicial','Esquina opuesta'],numbers:[['Distancia al cuadro (mm)',120]],spatial:true},
  solidPerspective: {label:'Perspectiva de un sólido existente',refs:['Sólido'],numbers:[['Sistema',0],['Dirección (°)',45],['Reducción',.5],['Distancia al cuadro (mm)',150]],spatial:true,solid:true},
  solidSection: {label:'Sección plana de un sólido existente',refs:['Sólido','Punto del plano A','Punto del plano B','Punto del plano C'],numbers:[],spatial:true,solid:true},
  solidUnfold: {label:'Desarrollo de un sólido existente',refs:['Sólido'],numbers:[],spatial:true,solid:true},
} as const satisfies Record<string,ToolSpec>
export { solidPerspectives }
export const platonicSolids = ['Tetraedro','Hexaedro','Octaedro','Dodecaedro','Icosaedro'] as const
export type TechnicalMode = keyof typeof technicalTools
export function technicalChoices(mode:TechnicalMode,index:number):readonly (readonly [string,number])[]|undefined {
  const contacts = [['Exterior',1],['Interior',-1]] as const
  const branches = [['Primera solución',1],['Segunda solución',-1]] as const
  const sides = [['Izquierda',1],['Derecha',-1]] as const
  if (mode==='lineCircleFillet') return [undefined,sides,contacts,branches][index]
  if (mode==='circleFillet') return [undefined,contacts,contacts,branches][index]
}
export function toolSpec(mode:TechnicalMode):ToolSpec { return technicalTools[mode] }
export function matchesTechnicalRefs(mode:TechnicalMode,count:number) {
  const spec=toolSpec(mode)
  return spec.polygon?count>=spec.refs.length&&count<=12:count===spec.refs.length
}
export function technicalReferenceType(mode:TechnicalMode,index:number) {
  const spec = toolSpec(mode)
  return spec.solid && index === 0 ? 'technical' : spec.spatial ? 'd-point' : 'point'
}
const modes = Object.keys(technicalTools) as [TechnicalMode, ...TechnicalMode[]]
export const TechnicalRecipeSchema = z.object({
  mode:z.enum(modes),
  values:z.array(z.number().min(-10000).max(10000)).max(4),
}).refine(recipe=>recipe.values.length===toolSpec(recipe.mode).numbers.length)
export type TechnicalRecipe = z.infer<typeof TechnicalRecipeSchema>
export type TechnicalLabel = {at:P2; text:string}
export type TechnicalDrawing = {
  point?:P2
  paths?:P2[][]
  auxiliary?:P2[][]
  foldLines?:P2[][]
  curvedSurface?:CurvedSurface
  spatial?:P3[][]
  faces?:P3[][]
  labels?:TechnicalLabel[]
  markers?:{at:P3;text:string}[]
  fold?:{axis:[P3,P3];point:P3;angle:number}
}

type Vec = readonly number[]
const epsilon=1e-8
const add=(p:Vec,q:Vec)=>p.map((x,i)=>x+q[i])
const subtract=(p:Vec,q:Vec)=>p.map((x,i)=>x-q[i])
const multiply=(p:Vec,k:number)=>p.map(x=>x*k)
const dot=(p:Vec,q:Vec)=>p.reduce((sum,x,i)=>sum+x*q[i],0)
const length=(p:Vec)=>Math.hypot(...p)
const normalized=(p:Vec)=>length(p)>epsilon?multiply(p,1/length(p)):null
const mid=(p:Vec,q:Vec)=>multiply(add(p,q),.5)
const cross=([x,y,z]:Vec,[u,v,w]:Vec):P3=>[y*w-z*v,z*u-x*w,x*v-y*u]
const p2=(p:Vec):P2=>[p[0],p[1]]
const p3=(p:Vec):P3=>[p[0],p[1],p[2]]
const normal2=([x,y]:Vec):P2=>[-y,x]
const rad=(d:number)=>d*Math.PI/180
const direction=(angle:number):P2=>[Math.cos(angle),Math.sin(angle)]
const angleOf=(p:Vec)=>Math.atan2(p[1],p[0])
const path=(...points:Vec[]):P2[]=>points.map(p2)
const path3=(...points:Vec[]):P3[]=>points.map(p3)
const closed=<P>(points:P[])=>[...points,points[0]]
const label=(at:Vec,text:string):TechnicalLabel=>({at:p2(at),text})
const metric=(value:number)=>new Intl.NumberFormat('es',{maximumFractionDigits:2}).format(value)
const samples=(count:number,f:(t:number)=>Vec)=>Array.from({length:count+1},(_,i)=>p2(f(i/count)))
const sampleArc=(center:Vec,r:number,start:number,sweep:number)=>samples(Math.max(8,Math.ceil(Math.abs(sweep)*18)),t=>add(center,multiply(direction(start+t*sweep),r)))
const sweepBetween=(u:Vec,v:Vec)=>Math.atan2(u[0]*v[1]-u[1]*v[0],dot(u,v))

function bisectorWings(start:Vec,end:Vec):P2[][] {
  const u=normalized(subtract(end,start))
  if(!u) return []
  const size=Math.min(length(subtract(end,start))/5,2.4)
  const arrow=(tip:Vec,axis:Vec)=>{
    const root=add(tip,multiply(axis,size)), n=multiply(normal2(axis),size*.28)
    return path(add(root,n),tip,subtract(root,n))
  }
  return [path(start,end),arrow(start,u),arrow(end,multiply(u,-1))]
}

function contactPoint(center:Vec,locus:Vec,radius:number,linkRadius:number,contact:number) {
  const axis = normalized(subtract(locus,center))
  if (!axis) return null
  return add(center,multiply(axis,contact===-1 && linkRadius>radius ? -radius : radius))
}

function tangentLink(center:Vec, start:Vec | null, end:Vec | null, radius:number):TechnicalDrawing|null {
  if (!start || !end || length(subtract(start,end))<epsilon) return null
  const a=subtract(start,center), b=subtract(end,center)
  return { paths:[sampleArc(center,radius,angleOf(a),sweepBetween(a,b))],
    auxiliary:[path(start,center,end)],labels:[label(center,'O'),label(start,'T₁'),label(end,'T₂')] }
}

function planar(recipe:TechnicalRecipe,points:P2[]):TechnicalDrawing|null {
  const [A,B,C,D,E]=points
  const [measure=0,param=0]=recipe.values
  if(recipe.mode==='coincidentPoint') return {point:A}
  const ab=length(subtract(B,A)), u=normalized(subtract(B,A)), bearing=u?angleOf(u):0
  switch(recipe.mode){
    case 'equalPoint': {
      const direction=normalized(subtract(D,C))
      return direction&&ab>epsilon?{point:p2(add(C,multiply(direction,ab)))}:null
    }
    case 'fixedAnglePoint':
      return u&&param>0?{point:p2(add(A,multiply(direction(bearing+rad(measure)),param)))}:null
    case 'symmetricPoint': {
      const axis=normalized(subtract(C,B))
      if(!axis) return null
      const foot=add(B,multiply(axis,dot(subtract(A,B),axis)))
      return {point:p2(subtract(multiply(foot,2),A))}
    }
    case 'tangentPoint': {
      const radius=length(subtract(C,B))
      if(!u||radius>=ab||radius<epsilon||Math.abs(measure)!==1) return null
      const base=angleOf(subtract(A,B))
      return {point:p2(add(B,multiply(direction(base+measure*Math.acos(radius/ab)),radius)))}
    }
    case 'dimLinear': {
      if(!u||Math.abs(measure)<epsilon) return null
      const normal=normal2(u), offset=multiply(normal,measure)
      const end1=add(A,offset), end2=add(B,offset), extension=multiply(normal,Math.sign(measure)*2)
      return {paths:[...bisectorWings(end1,end2),path(A,add(end1,extension)),path(B,add(end2,extension))],
        labels:[label(add(mid(end1,end2),extension),`${metric(ab)} mm`)]}
    }
    case 'golden': {
      if(!u) return null
      const phi=(1+Math.sqrt(5))/2
      const division=add(A,multiply(u,ab/phi)), marker=multiply(normal2(u),2)
      return {paths:[path(A,B),path(subtract(division,marker),add(division,marker))],labels:[label(division,'Φ')]}
    }
    case 'rectifyArc':
    case 'rectify': {
      const guide=normalized(subtract(D,C))
      const degrees=recipe.mode==='rectify'?360:measure
      if (!u||!guide||degrees<=0||degrees>360) return null
      const distance=ab*rad(degrees)
      return {paths:[path(C,add(C,multiply(guide,distance)))],
        labels:[label(C,`${recipe.mode==='rectify'?'2πr':'r·θ'} ≈ ${metric(distance)} mm`)]}
    }
    case 'bisector': {
      if(!u) return null
      const center=mid(A,B),offset=multiply(normal2(u),ab*.75)
      return {paths:[path(subtract(center,offset),add(center,offset))],labels:[label(center,'M')]}
    }
    case 'angleBisector':
    case 'fillet':
    case 'dimAngle': {
      const v=normalized(subtract(A,B)),w=normalized(subtract(C,B))
      if(!v||!w) return null
      const sweep=sweepBetween(v,w), size=Math.abs(sweep), b=normalized(add(v,w))
      if(!b||size<epsilon) return null
      if(recipe.mode==='angleBisector') return {paths:[path(B,add(B,multiply(b,Math.max(ab,length(subtract(C,B))))))]}
      if(measure<=0) return null
      if(recipe.mode==='dimAngle') {
        const trace=sampleArc(B,measure,angleOf(v),sweep)
        const first=bisectorWings(trace[0],trace[1])[1],last=bisectorWings(trace.at(-2)!,trace.at(-1)!)[2]
        return {paths:[trace,first,last],labels:[label(add(B,multiply(b,measure+3)),`${metric(size*180/Math.PI)}°`)]}
      }
      const t=measure/Math.tan(size/2), center=add(B,multiply(b,measure/Math.sin(size/2)))
      const start=subtract(add(B,multiply(v,t)),center),end=subtract(add(B,multiply(w,t)),center)
      return {paths:[sampleArc(center,measure,angleOf(start),sweepBetween(start,end))],
        labels:[label(center,'O'),label(add(center,start),'T₁'),label(add(center,end),'T₂')]}
    }
    case 'divide': {
      if(!u||!Number.isInteger(measure)||measure<2||measure>80) return null
      const n=normal2(u)
      const stops=Array.from({length:measure-1},(_,i)=>add(A,multiply(subtract(B,A),(i+1)/measure)))
      return {paths:[path(A,B),...stops.map(p=>path(subtract(p,multiply(n,1.3)),add(p,multiply(n,1.3))))],
        labels:stops.length<=12?stops.map((p,i)=>label(add(p,multiply(n,2)),String(i+1))):[]}
    }
    case 'regular': {
      if(!u||!Number.isInteger(measure)||measure<3||measure>60) return null
      const turn=2*Math.PI/measure
      const vertices=[A,B]
      for(let i=1;i<measure-1;i++) vertices.push(p2(add(vertices[i],multiply(direction(bearing+i*turn),ab))))
      return {paths:[closed(vertices)]}
    }
    case 'length':
    case 'copyAngle':
    case 'equal':
    case 'angle': {
      const origin=recipe.mode==='length'?C:recipe.mode==='copyAngle'?D:A
      const ray=recipe.mode==='length'?D:recipe.mode==='copyAngle'?E:B
      const base=normalized(subtract(ray,origin))
      const originalA=recipe.mode==='copyAngle'?normalized(subtract(A,B)):null,originalB=recipe.mode==='copyAngle'?normalized(subtract(C,B)):null
      if(!base||(recipe.mode==='copyAngle'&&(!originalA||!originalB))) return null
      const value=recipe.mode==='angle'?rad(measure):originalA&&originalB?sweepBetween(originalA,originalB):0
      const size=recipe.mode==='length'?ab:recipe.mode==='angle'?param:measure
      return size>epsilon?{paths:[path(origin,add(origin,multiply(direction(angleOf(base)+value),size)))]}:null
    }
    case 'translate': return {paths:[closed([A,B,C].map(p=>p2(add(p,subtract(E,D)))))]}
    case 'rotate':
    case 'scale':
    case 'reflect':
    case 'central':
    case 'similarity':
    case 'affinity': {
      const axis=E?normalized(subtract(E,D)):null
      if((recipe.mode==='scale'||recipe.mode==='affinity')&&Math.abs(measure)<epsilon) return null
      if((recipe.mode==='reflect'||recipe.mode==='affinity')&&!axis) return null
      const pts=[A,B,C].map(p=>{
        const v=subtract(p,D)
        if(recipe.mode==='central') return p2(subtract(D,v))
        if(recipe.mode==='similarity') return p2(add(D,multiply(direction(angleOf(v)+rad(param)),length(v)*measure)))
        if(recipe.mode==='rotate') return p2(add(D,multiply(direction(angleOf(v)+rad(measure)),length(v))))
        if(recipe.mode==='scale') return p2(add(D,multiply(v,measure)))
        const n=normal2(axis!)
        return p2(add(p,multiply(n,dot(v,n)*(recipe.mode==='reflect'?-2:measure-1))))
      })
      return {paths:[closed(pts)]}
    }
    case 'tangent': {
      const r=length(subtract(C,B))
      if(!u||r<=epsilon||ab<r-epsilon) return null
      if (Math.abs(ab-r)<=epsilon) {
        const n=multiply(normal2(u),r)
        return {paths:[path(subtract(A,n),add(A,n))],labels:[label(A,'T')]}
      }
      const d=angleOf(subtract(A,B)), delta=Math.acos(r/ab)
      const touches=[d+delta,d-delta].map(t=>add(B,multiply(direction(t),r)))
      return {paths:touches.map(t=>path(A,t)),labels:touches.map((t,i)=>label(t,`T${i+1}`))}
    }
    case 'commonTangents': {
      const axis=normalized(subtract(C,A)), gap=length(subtract(C,A)), r=ab, R=length(subtract(D,C))
      if(!axis||r<=epsilon||R<=epsilon) return null
      const paths=[1,-1].flatMap(sign=>{
        const k=(r-sign*R)/gap
        if(Math.abs(k)>1+epsilon) return []
        const h=Math.sqrt(Math.max(0,1-k*k))
        if (h<epsilon) {
          const touch=add(A,multiply(axis,k*r)), direction=multiply(normal2(axis),Math.max(r,R))
          return [path(subtract(touch,direction),add(touch,direction))]
        }
        return [h,-h].map(side=>{
          const n=add(multiply(axis,k),multiply(normal2(axis),side))
          return path(add(A,multiply(n,r)),add(C,multiply(n,sign*R)))
        })
      })
      return paths.length?{paths}:null
    }
    case 'lineCircleFillet': {
      const [,side,contact,branch] = recipe.values
      const r=length(subtract(D,C)), locusRadius=Math.abs(r+contact*measure)
      if (!u || measure<=epsilon || r<=epsilon || locusRadius<=epsilon ||
        [side,contact,branch].some(sign=>Math.abs(sign)!==1)) return null
      const offset=multiply(normal2(u),side*measure), origin=add(A,offset)
      const foot=add(origin,multiply(u,dot(subtract(C,origin),u)))
      const alongSquared=locusRadius**2-length(subtract(C,foot))**2
      if(alongSquared < -epsilon) return null
      const center=add(foot,multiply(u,branch*Math.sqrt(Math.max(0,alongSquared))))
      return tangentLink(center,subtract(center,offset),contactPoint(C,center,r,measure,contact),measure)
    }
    case 'circleFillet': {
      const [,firstContact,secondContact,branch] = recipe.values
      const r=ab, R=length(subtract(D,C))
      const first=Math.abs(r+firstContact*measure), second=Math.abs(R+secondContact*measure)
      if (Math.min(measure,r,R,first,second)<=epsilon || [firstContact,secondContact,branch].some(sign=>Math.abs(sign)!==1)) return null
      const centers=intersectCircles(A,first,C,second)
      if(!centers) return null
      const center=centers[branch===1?0:1]
      return tangentLink(center,contactPoint(A,center,r,measure,firstContact),contactPoint(C,center,R,measure,secondContact),measure)
    }
    case 'oval': {
      if (!u || param<=0 || measure<=param) return null
      const r=param/2, c=measure-r, R=(c*c+param*param-r*r)/(2*(param-r)), d=R-param
      const theta=Math.atan2(d,c)
      const transform=([x,y]:P2)=>p2(add(A,add(multiply(u,x),multiply(normal2(u),y))))
      return {paths:[
        sampleArc([c,0],r,-theta,2*theta),sampleArc([0,-d],R,theta,Math.PI-2*theta),
        sampleArc([-c,0],r,Math.PI-theta,2*theta),sampleArc([0,d],R,Math.PI+theta,Math.PI-2*theta),
      ].map(trace=>trace.map(transform))}
    }
    case 'ellipseIsometric': {
      if(!u||measure<=0) return null
      // The four centres are the obtuse vertices and the intersections of the
      // two long-diagonal normals through opposing side midpoints of the rhombus.
      const small=measure/3, c=2*small, h=Math.sqrt(3)*c, large=small+2*c
      const transform=([x,y]:P2)=>p2(add(A,add(multiply(u,x),multiply(normal2(u),y))))
      const traces=[sampleArc([0,-h],large,Math.PI/3,Math.PI/3),
        sampleArc([-c,0],small,2*Math.PI/3,2*Math.PI/3),
        sampleArc([0,h],large,4*Math.PI/3,Math.PI/3),
        sampleArc([c,0],small,5*Math.PI/3,2*Math.PI/3)]
      return {paths:traces.map(trace=>trace.map(transform))}
    }
    case 'ovoid': {
      if(!u||measure<=0) return null
      const r=measure, n=normal2(u)
      const traces=[sampleArc([0,0],r,Math.PI,Math.PI),sampleArc([-r,0],2*r,0,Math.PI/4),
        sampleArc([0,r],(2-Math.SQRT2)*r,Math.PI/4,Math.PI/2),sampleArc([r,0],2*r,3*Math.PI/4,Math.PI/4)]
      const transform=([x,y]:P2)=>p2(add(A,add(multiply(n,-x),multiply(u,y))))
      return {paths:traces.map(trace=>trace.map(transform))}
    }
    case 'spiral':
    case 'cycloid':
    case 'involute': {
      const turns=recipe.mode==='involute'?measure:param
      const size=recipe.mode==='involute'?ab:measure
      if(!u||size<=0||turns<=0||turns>12) return null
      return {paths:[samples(Math.ceil(90*turns),t=>{
        const angle=t*turns*Math.PI*2
        if(recipe.mode==='spiral') return add(A,multiply(direction(angle+bearing),size*t*turns))
        const [x,y]=recipe.mode==='cycloid'?[angle-Math.sin(angle),1-Math.cos(angle)]
          :[Math.cos(angle)+angle*Math.sin(angle),Math.sin(angle)-angle*Math.cos(angle)]
        return add(A,multiply(add(multiply(u,x),multiply(normal2(u),y)),size))
      })]}
    }
    case 'dimRadius':
    case 'dimDiameter': {
      if(!u) return null
      const diameter=recipe.mode==='dimDiameter'
      return {paths:bisectorWings(diameter?subtract(A,subtract(B,A)):A,B),labels:[label(add(B,multiply(normal2(u),3)),`${diameter?'⌀':'R'}${metric(ab*(diameter?2:1))} mm`)]}
    }
  }
  return null
}

function box(A:P3,B:P3) {
  const [x,y,z]=A,[u,v,w]=B
  if([u-x,v-y,w-z].some(value=>Math.abs(value)<epsilon)) return null
  const points:P3[]=[[x,y,z],[u,y,z],[u,v,z],[x,v,z],[x,y,w],[u,y,w],[u,v,w],[x,v,w]]
  const faces=[[0,1,2,3],[4,7,6,5],[0,4,5,1],[1,5,6,2],[2,6,7,3],[3,7,4,0]].map(face=>face.map(i=>points[i]))
  const edges=[[0,1],[1,2],[2,3],[3,0],[4,5],[5,6],[6,7],[7,4],[0,4],[1,5],[2,6],[3,7]].map(edge=>edge.map(i=>points[i]))
  return {faces,edges}
}
export function rotateSpatial(point:P3,axis:[P3,P3],angle:number):P3 {
  const [A,B]=axis, vector=normalized(subtract(B,A))
  if(!vector) return point
  const v=subtract(point,A), c=Math.cos(angle), t=Math.sin(angle)
  return p3(add(A,add(add(multiply(v,c),multiply(cross(vector,v),t)),multiply(vector,dot(vector,v)*(1-c)))))
}

function spatial(recipe:TechnicalRecipe,points:P3[]):TechnicalDrawing|null {
  const [A,B,C,D,E,F]=points
  const [value=0,param=0]=recipe.values
  const vector=subtract(B,A), axis=normalized(vector)
  switch(recipe.mode){
    case 'dLine': {
      if(!axis) return null
      const extent=Math.max(50,length(vector)*2)
      const markers=([['H',2],['V',1]] as const).flatMap(([text,index])=>{
        const t=Math.abs(vector[index])>epsilon?-A[index]/vector[index]:Infinity
        return Number.isFinite(t)?[{at:p3(add(A,multiply(vector,t))),text}]:[]
      })
      return {spatial:[path3(subtract(A,multiply(axis,extent)),add(B,multiply(axis,extent)))],markers}
    }
    case 'dParallel': return axis?{spatial:[path3(A,B),path3(C,add(C,vector))]}:null
    case 'dPerpendicular': {
      if(!axis) return null
      const foot=p3(add(A,multiply(axis,dot(subtract(C,A),axis))))
      return length(subtract(C,foot))>epsilon?{spatial:[path3(A,B),path3(C,foot)],markers:[{at:foot,text:'H'}]}:null
    }
    case 'dPointDistance': {
      const normal=normalized(cross(subtract(C,B),subtract(D,B)))
      if(!normal) return null
      const distance=dot(subtract(A,B),normal)
      const foot=p3(subtract(A,multiply(normal,distance)))
      return {spatial:[path3(A,foot)],markers:[{at:foot,text:`H · ${metric(Math.abs(distance))} mm`}]}
    }
    case 'dPolyPrism':
    case 'dPolygon': {
      const normal=normalized(cross(vector,subtract(C,A)))
      if(!normal||new Set(points.map(p=>p.join(','))).size!==points.length||
        points.some(point=>Math.abs(dot(normal,subtract(point,A)))>1e-6)) return null
      // Positive winding for every edge excludes concave and self-intersecting bases.
      if(points.some((point,i)=>{
        const edge=subtract(points[(i+1)%points.length],point)
        return points.some(other=>dot(normal,cross(edge,subtract(other,point))) < -1e-7)
      })) return null
      if(recipe.mode==='dPolygon') return {spatial:[closed(points)],faces:[points]}
      if(value<=0) return null
      const top=points.map(point=>p3(add(point,multiply(normal,value))))
      const sides=points.map((point,i)=>{
        const j=(i+1)%points.length
        return [point,points[j],top[j],top[i]]
      })
      return {spatial:[closed(points),closed(top),...points.map((point,i)=>path3(point,top[i]))],faces:[points,top,...sides]}
    }
    case 'dIntersection': {
      const normal=cross(subtract(D,C),subtract(E,C)), denominator=dot(normal,vector)
      if(Math.abs(denominator)<=epsilon) return null
      const P=p3(add(A,multiply(vector,dot(normal,subtract(C,A))/denominator)))
      const t=dot(normal,subtract(C,A))/denominator
      return {spatial:[path3(add(A,multiply(vector,Math.min(0,t))),add(A,multiply(vector,Math.max(1,t))))],markers:[{at:P,text:'I'}]}
    }
    case 'dPlaneIntersection': {
      const u=normalized(cross(vector,subtract(C,A))),v=normalized(cross(subtract(E,D),subtract(F,D)))
      if(!u||!v) return null
      const axis=cross(u,v), lengthSquared=dot(axis,axis)
      if(lengthSquared<epsilon) return null
      const origin=multiply(add(multiply(cross(v,axis),dot(u,A)),multiply(cross(axis,u),dot(v,D))),1/lengthSquared)
      const tangent=multiply(axis,1/Math.sqrt(lengthSquared))
      const ends=points.map(point=>dot(subtract(point,origin),tangent))
      return {spatial:[path3(add(origin,multiply(tangent,Math.min(...ends)-10)),add(origin,multiply(tangent,Math.max(...ends)+10)))],
        markers:[{at:p3(origin),text:'I'}]}
    }
    case 'dLength': {
      if(!axis) return null
      const L=length(vector),origin:P2=[Math.max(A[0],B[0])+12,Math.max(A[2],B[2])+15]
      return {spatial:[path3(A,B)],paths:bisectorWings(origin,[origin[0]+L,origin[1]]),labels:[label(add(origin,[2,3]),`${metric(L)} mm`)]}
    }
    case 'dRotate': {
      if(length(subtract(C,B))<epsilon) return null
      const result=rotateSpatial(A,[B,C],rad(value))
      return {spatial:[path3(B,C),path3(A,result)],markers:[{at:result,text:'A girado'}]}
    }
    case 'dFold': {
      if(!axis||Math.abs(A[2])>epsilon||Math.abs(B[2])>epsilon) return null
      const v=subtract(C,A), n=cross(axis,[0,0,1])
      if(length(cross(axis,v))<epsilon) return null
      const angle=Math.atan2(-v[2],-dot(v,n))
      const target=rotateSpatial(C,[A,B],angle)
      return {spatial:[closed([A,B,C]),closed([A,B,target])],markers:[{at:target,text:'(C)'}],fold:{axis:[A,B],point:C,angle}}
    }
    case 'dChange': {
      const u=normalized([C[0]-B[0],C[1]-B[1]])
      if(!u||Math.abs(B[2])>epsilon||Math.abs(C[2])>epsilon) return null
      const b=[B[0],-B[1]],dir=[u[0],-u[1]], newOrigin=add(b,multiply(dir,dot(subtract([A[0],-A[1]],b),dir)))
      const elevation=add(newOrigin,multiply(normal2(dir),A[2]))
      return {paths:[path(b,[C[0],-C[1]]),path([A[0],-A[1]],newOrigin,elevation)],
        labels:[label(b,'LT₁'),label(elevation,'A₁′')]}
    }
    case 'dPrism':
    case 'dPyramid':
    case 'dUnfold': {
      const normal=normalized(cross(vector,subtract(C,A)))
      if(!normal||(recipe.mode!=='dPyramid'&&value<=0)) return null
      if(recipe.mode==='dUnfold'){
        const ab=length(vector),bc=length(subtract(C,B)),ca=length(subtract(A,C)), dx=dot(subtract(C,A),vector)/ab, dy=Math.sqrt(Math.max(0,ca**2-dx**2))
        const offset:P2=[Math.max(A[0],B[0],C[0])+12,10]
        const paths=[closed(path([0,0],[ab,0],[ab+bc,0],[ab+bc+ca,0],[ab+bc+ca,value],[ab+bc,value],[ab,value],[0,value])),
          path([ab,0],[ab,value]),path([ab+bc,0],[ab+bc,value]),
          path([0,0],[dx,-dy],[ab,0]),path([0,value],[dx,value+dy],[ab,value])]
        return {paths:paths.map(line=>line.map(p=>p2(add(p,offset))))}
      }
      if(recipe.mode==='dPyramid') {
        if(Math.abs(dot(normal,subtract(D,A)))<epsilon) return null
        return {spatial:[closed([A,B,C]),...([A,B,C].map(p=>path3(p,D)))],faces:[[A,B,C],[A,B,D],[B,C,D],[C,A,D]]}
      }
      const top=[A,B,C].map(p=>p3(add(p,multiply(normal,value))))
      return {spatial:[closed([A,B,C]),closed(top),...[A,B,C].map((p,i)=>path3(p,top[i]))],
        faces:[[A,B,C],top,[A,B,top[1],top[0]],[B,C,top[2],top[1]],[C,A,top[0],top[2]]]}
    }
    case 'dCylinder':
    case 'dCone': {
      if(!axis||value<=0) return null
      const u=normalized(cross(axis,Math.abs(axis[2])>.85?[0,1,0]:[0,0,1]))!, v=cross(axis,u)
      const base=Array.from({length:48},(_,index)=>{
        const t=index*Math.PI/24
        return p3(add(A,multiply(add(multiply(u,Math.cos(t)),multiply(v,Math.sin(t))),value)))
      })
      const upper=base.map(p=>recipe.mode==='dCone'?B:p3(add(p,vector)))
      const faces=[base,...(recipe.mode==='dCone'?[]:[upper]),...base.map((p,i)=>{
        const j=(i+1)%base.length
        return recipe.mode==='dCone'?[p,base[j],B]:[p,base[j],upper[j],upper[i]]
      })]
      return {faces,spatial:[closed(base),...(recipe.mode==='dCone'?[]:[closed(upper)]),...base.filter((_,i)=>i%12===0).map((p,i)=>path3(p,upper[i*12]))],
        curvedSurface:{kind:recipe.mode==='dCone'?'cone':'cylinder',base:A,top:B,radius:value}}
    }
    case 'dSphere': return axis ? sphereMesh(A,length(vector)) : null
    case 'dConvexHull': {
      const solid = convexSolid(points)
      return (solid.faces?.length ?? 0) >= 4 ? solid : null
    }
    case 'dPlatonic': {
      if(!axis||!platonicSolids[value]) return null
      const signs=[-1,1]
      const cube=signs.flatMap(x=>signs.flatMap(y=>signs.map(z=>[x,y,z] as P3)))
      const phi=(1+Math.sqrt(5))/2
      const cycles=(x:number,y:number)=>signs.flatMap(a=>signs.flatMap(b=>[
        [0,a*x,b*y],[b*y,0,a*x],[a*x,b*y,0],
      ] as P3[]))
      const vertices:P3[][]=[cube.filter(([x,y,z])=>x*y*z===1),cube,
        signs.flatMap(sign=>[[sign,0,0],[0,sign,0],[0,0,sign]] as P3[]),
        [...cube,...cycles(phi,1/phi)],cycles(1,phi)]
      const radius=length(vector)/length(vertices[value][0])
      return convexSolid(vertices[value].map(vertex=>p3(add(A,multiply(vertex,radius)))))
    }
    case 'dBox':
    case 'dSection':
    case 'iso':
    case 'dimetric':
    case 'trimetric':
    case 'cabinet':
    case 'military':
    case 'perspective': {
      const solid=box(A,B)
      if(!solid) return null
      const shape={spatial:solid.edges,faces:solid.faces}
      if(recipe.mode==='dBox') return shape
      if(recipe.mode==='dSection'){
        const section=sectionSolid(shape,[C,D,E])
        return section&&{...section,spatial:[...solid.edges,...(section.spatial??[])]}
      }
      const kind=['iso','dimetric','trimetric','cabinet','military','perspective'].indexOf(recipe.mode)
      return projectSolid(shape,[kind,value,param,value])
    }
  }
  return null
}

export function constructTechnical(recipe:TechnicalRecipe,points:(P2|P3)[]):TechnicalDrawing|null {
  const spec=toolSpec(recipe.mode)
  const dimension=spec.spatial?3:2
  if(!matchesTechnicalRefs(recipe.mode,points.length)||points.some(point=>point.length!==dimension||!point.every(Number.isFinite))) return null
  const drawing=spec.spatial?spatial(recipe,points as P3[]):planar(recipe,points as P2[])
  return drawing
}
