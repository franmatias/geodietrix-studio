import { add, dot, mul, norm, sub, type Point } from '../content/plane-construction'

export type Tool = 'escuadra'|'cartabon'|'compas'|'regla'|'escalimetro'|'transportador'|'lapiz'|'goma'|'plantilla'|'cepillo'|'puente'
export type Hardness = '2H'|'HB'
export type Challenge = 'libre'|'paralelas'|'angulos'|'enlace'|'medidas'|'limpieza'
export type Pose = { at: Point; angle: number }
export type Segment = { type: 'line'; a: Point; b: Point; lead: Hardness; tool?: Tool; coupled?: boolean; combination?: 75|105 }
export type CompassArc = { type: 'arc'; c: Point; radius: number; start: number; sweep: number; lead: Hardness }
export type Punch = { type: 'pin'|'tick'; a: Point; angle?: number; lead: Hardness }
export type Mark = Segment | CompassArc | Punch

const TOLERANCE = 1
const PHI = Math.PI / 180
export const paper = { width: 297, height: 210 }
export const slotOffsets = [-8,0,8]
const direction = (degrees:number):Point => [Math.cos(degrees*PHI),-Math.sin(degrees*PHI)]
export const bearing = (a:Point,b:Point) => Math.atan2(a[1]-b[1],b[0]-a[0]) / PHI
export const turnGap = (a:number,b:number) => ((b-a+540)%360+360)%360-180
export const normalizeAngle = (angle:number) => ((angle%360)+360)%360
export const angularDistance = (a:number,b:number) => Math.abs(turnGap(a,b))
export const axisDistance = (a:number,b:number) => Math.min(angularDistance(a,b),angularDistance(a,b+180))
export const radial = (center:Point,r:number,angle:number) => add(center,mul(direction(angle),r))
export const measure = (a:Point,b:Point) => norm(sub(a,b))
export const poseToPaper = (pose:Pose,[x,y]:Point):Point => {
  const [cos,negativeSin] = direction(pose.angle)
  return add(pose.at,[x*cos-y*negativeSin,x*negativeSin+y*cos])
}
export const paperToPose = (pose:Pose,p:Point):Point => poseToPaper({at:[0,0],angle:-pose.angle},sub(p,pose.at))
export const projectOn = (p:Point,a:Point,b:Point,limit=false):Point => {
  const ab=sub(b,a)
  const scalar=dot(sub(p,a),ab)/dot(ab,ab)
  return add(a,mul(ab,limit?Math.min(1,Math.max(0,scalar)):scalar))
}
export const lineMark = (a:Point,b:Point,lead:Hardness='HB'):Segment => ({type:'line',a,b,lead})
export const contactLine = (pose:Pose,edge:'base'|'lateral'): [Point,Point] =>
  [pose.at,poseToPaper(pose,edge==='base'?[68,0]:[0,-68])]

export function draftingTrianglesOverlap(bevel:Pose,square:Pose) {
  const first=([[0,0],[90,0],[0,-90/Math.sqrt(3)]] as Point[]).map(p=>poseToPaper(bevel,p))
  const second=([[0,0],[68,0],[0,-68]] as Point[]).map(p=>poseToPaper(square,p))
  const normals=[first,second].flatMap(vertices=>vertices.map((p,i)=>{
    const [x,y]=sub(vertices[(i+1)%3],p)
    return [-y,x] as Point
  }))
  return normals.every(normal=>{
    const a=first.map(p=>dot(p,normal)), b=second.map(p=>dot(p,normal))
    return Math.max(...a)>Math.min(...b)+1e-5 && Math.max(...b)>Math.min(...a)+1e-5
  })
}

export function coupling(bevel:Pose,slide:number,quarter:boolean):Pose {
  const support=poseToPaper(bevel,[0,-90/Math.sqrt(3)])
  const angle=bevel.angle-30
  const contact=radial(support,slide,angle)
  const squareAngle=angle+225+(quarter?90:0)
  return {at:sub(contact,poseToPaper({at:[0,0],angle:squareAngle},[68,0])),angle:squareAngle}
}

export const angleTargets: {point:Point; angle:75|105}[] = [{point:[86,140],angle:75},{point:[205,140],angle:105}]
export const linkTemplate = (() => {
  const height=125, c:Point=[162,94], outer=20, radius=24
  const center:Point=[c[0]-Math.sqrt((outer+radius)**2-(c[1]-(height-radius))**2),height-radius]
  return {line:[ [48,height],[233,height] ] as [Point,Point], c, outer, radius, center,
    tangencies:[[center[0],height] as Point,radial(center,radius,bearing(center,c))]}
})()
export const measureTemplate = {
  segment:[[68,80],[105,80]] as [Point,Point], origin:[170,125] as Point, arm:48, angle:112, metres:1.85,
}
export const healthOutline: Segment[] = [
  lineMark([83,58],[184,58]),lineMark([184,58],[205,90]),lineMark([205,90],[205,137]),
  lineMark([205,137],[83,137]),lineMark([83,137],[83,58]),lineMark([105,94],[182,94]),
]
export const healthGuides:Segment[] = [[97,78],[145,73],[149,112],[110,119],[179,117]]
  .map(([x,y])=>lineMark([x,y],[x+14,y],'2H'))
export const healthDebris:Point[] = Array.from({length:22},(_,i)=>[90+(i*23)%113,63+(i*37)%68])

export const briefing:Record<Challenge,{title:string; task:string}> = {
  libre:{title:'Práctica libre',task:'Combina instrumental y lápices sobre la lámina. La cuadrícula representa milímetros de papel.'},
  paralelas:{title:'1 · Haz de paralelas',task:'Ancla el cartabón, acopla la escuadra y deslízala por el apoyo. Traza cinco paralelas a 60° y cinco perpendiculares, separadas al menos 2 mm. Usa los dos catetos del patín.'},
  angulos:{title:'2 · Suma de ángulos',task:'Desde A y B, traza sendos rayos de 75° y 105° sobre la horizontal positiva. Usa las combinaciones de escuadra y cartabón.'},
  enlace:{title:'3 · Enlace con compás',task:'Construye un acuerdo exterior de radio 24, tangente al lado superior de la recta y a la izquierda de la circunferencia. Prepara dos auxiliares 2H y repasa el arco con HB. Puedes apoyar la aguja con un clic o colocarla con el tirador.'},
  medidas:{title:'4 · Lectura de medidas',task:'Mide AB con el escalímetro a 1:50 y anota su longitud real en metros. Centra el transportador en O, alinea el 0° con el rayo horizontal y mide la abertura desde la escala correcta.'},
  limpieza:{title:'5 · Higiene del plano',task:'Coloca una ranura sobre cada auxiliar 2H y bórrala por la abertura. Las aristas HB deben quedar intactas. Barre las virutas con el cepillo.'},
}

export type Evaluation = {label:string; pass:boolean}
type Assessment = {
  marks: Mark[]; debris: Point[]; smudges: Point[]; protectedErase: number
  usedProtractor: boolean; measuredAngle: boolean; scaleRead: boolean
  distance: number | null; angle: number | null
}

export function evaluateBoard(challenge: Challenge,state:Assessment):Evaluation[] {
  const item=(label:string,pass:boolean)=>({label,pass})
  const lines=state.marks.filter(mark=>mark.type==='line')
  if(challenge==='paralelas') {
    function count(angle:number) {
      const normal=direction(angle+90), offsets:number[]=[]
      for(const s of lines.filter(s=>s.tool==='escuadra'&&s.coupled&&measure(s.a,s.b)>=12&&axisDistance(bearing(s.a,s.b),angle)<=TOLERANCE)) {
        const offset=dot(s.a,normal)
        if(offsets.every(previous=>Math.abs(previous-offset)>=2)) offsets.push(offset)
      }
      return offsets.length
    }
    const parallel=count(60), perpendicular=count(150)
    return [item(`Paralelas a 60° · ${Math.min(parallel,5)}/5`,parallel>=5),item(`Perpendiculares · ${Math.min(perpendicular,5)}/5`,perpendicular>=5)]
  }
  if(challenge==='angulos') return [
    ...angleTargets.map(({point,angle})=>item(`Rayo de ${angle}°`,lines.some(s=>{
      if(s.combination!==angle||measure(s.a,s.b)<12) return false
      return (measure(s.a,point)<=TOLERANCE&&angularDistance(bearing(s.a,s.b),angle)<=TOLERANCE)
        || (measure(s.b,point)<=TOLERANCE&&angularDistance(bearing(s.b,s.a),angle)<=TOLERANCE)
    }))),item('Construcción sin transportador',!state.usedProtractor),
  ]
  if(challenge==='enlace') {
    const arcs=state.marks.filter((mark):mark is CompassArc=>mark.type==='arc'&&mark.lead==='HB')
    return [
      item('Dos auxiliares 2H',state.marks.filter(mark=>mark.lead==='2H'&&(mark.type==='line'||mark.type==='arc')).length>=2),
      item('Centro y radio del acuerdo',arcs.some(s=>measure(s.c,linkTemplate.center)<=TOLERANCE&&Math.abs(s.radius-linkTemplate.radius)<=TOLERANCE)),
      item('Tangencias con la recta y la circunferencia',arcs.some(s=>{
        if(measure(s.c,linkTemplate.center)>TOLERANCE||Math.abs(s.radius-linkTemplate.radius)>TOLERANCE||Math.abs(s.sweep)>=190) return false
        const angles=[s.start,s.start+s.sweep]
        const expected=[-90,bearing(s.c,linkTemplate.c)]
        return linkTemplate.tangencies.every((t,i)=>angles.some(angle=>
          angularDistance(angle,expected[i])<=TOLERANCE&&measure(radial(s.c,s.radius,angle),t)<=TOLERANCE))
      })),
    ]
  }
  if(challenge==='medidas') return [
    item('Escalímetro colocado a 1:50 · longitud real',state.scaleRead&&state.distance!==null&&Math.abs(state.distance-measureTemplate.metres)<=.05+1e-8),
    item('Goniómetro alineado · ángulo',state.measuredAngle&&state.angle!==null&&Math.abs(state.angle-measureTemplate.angle)<=TOLERANCE),
  ]
  if(challenge==='limpieza') return [
    item('Auxiliares retiradas a través de la plantilla',state.protectedErase>=healthGuides.length&&lines.every(s=>s.lead!=='2H')),
    item('Todas las aristas HB conservadas',healthOutline.every(edge=>lines.some(s=>s.lead==='HB'&&measure(s.a,edge.a)<.1&&measure(s.b,edge.b)<.1))),
    item('Papel limpio y libre de virutas',!state.debris.length&&!state.smudges.length),
  ]
  return []
}

export function hitMark(mark:Mark,point:Point,radius:number) {
  if(mark.type==='line') return measure(projectOn(point,mark.a,mark.b,true),point)<=radius
  if(mark.type!=='arc') return measure(mark.a,point)<=radius
  const angle=bearing(mark.c,point)
  const travelled=normalizeAngle((angle-mark.start)*Math.sign(mark.sweep))
  return (travelled<=Math.abs(mark.sweep)&&Math.abs(measure(mark.c,point)-mark.radius)<=radius)
    || [mark.start,mark.start+mark.sweep].some(a=>measure(point,radial(mark.c,mark.radius,a))<=radius)
}

export function insideSlot(pose:Pose, point:Point) {
  const [x,y]=paperToPose(pose,point)
  return Math.abs(x)<=10 && slotOffsets.some(row=>Math.abs(y-row)<=1.4)
}

export function svgMark(mark:Mark):string {
  if(mark.type==='line') return `M${mark.a.join(' ')}L${mark.b.join(' ')}`
  if(mark.type==='arc') {
    const a=radial(mark.c,mark.radius,mark.start), b=radial(mark.c,mark.radius,mark.start+mark.sweep)
    if(Math.abs(mark.sweep)>=359.99) {
      const m=radial(mark.c,mark.radius,mark.start+180)
      return `M${a.join(' ')}A${mark.radius} ${mark.radius} 0 1 ${+(mark.sweep<0)} ${m.join(' ')}A${mark.radius} ${mark.radius} 0 1 ${+(mark.sweep<0)} ${a.join(' ')}`
    }
    return `M${a.join(' ')}A${mark.radius} ${mark.radius} 0 ${+(Math.abs(mark.sweep)>180)} ${+(mark.sweep<0)} ${b.join(' ')}`
  }
  if(mark.type==='pin') return `M${mark.a.join(' ')}h.01`
  return `M${radial(mark.a,1.3,(mark.angle??0)+90).join(' ')}L${radial(mark.a,1.3,(mark.angle??0)-90).join(' ')}`
}
