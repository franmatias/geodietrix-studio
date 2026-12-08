import { colorValues, solids, type Placement, type SolidKind } from '../domain/piece-workbench'
import { block, size, unique, type Cell, type Section } from '../domain/solid'
import { advancedIsometricModels } from './advanced-isometric-models'

export type SolidGuideStep = {
  text: string
  view: 'front' | 'top' | 'left' | 'iso'
  cells: Cell[]
  shapes?: Placement[]
  section?: Section
  hidden?: boolean
}

export type SolidExercise = {
  id: string
  title: string
  level: 'Básico' | 'Intermedio' | 'Avanzado'
  statement: string
  model: Cell[]
  shapes?: Placement[]
  section?: Section
  guide?: SolidGuideStep[]
}

function constructionGuide(model: Cell[]): SolidGuideStep[] {
  const steps: SolidGuideStep[] = []
  for (let z = 0; z < size; z++) for (let y = 0; y < size; y++) {
    const row = model.filter(cell => cell[2] === z && cell[1] === y).sort((a, b) => a[0] - b[0])
    if (!row.length) continue
    const positions = row.map(cell => cell[0]).join(', ')
    steps.push({ text: `En planta, elige la capa Z = ${z}. En la fila Y = ${y}, coloca los bloques con X = ${positions}.`,
      view: 'top', cells: [...(steps.at(-1)?.cells ?? []), ...row] })
  }
  return steps
}

function sectionGuide(model: Cell[], section: Section): SolidGuideStep[] {
  const name = ['X', 'Y', 'Z'][section.axis]
  const side = section.keep === 'low' ? '<' : '≥'
  const from = (['left', 'front', 'top'] as const)[section.axis]
  const base: Pick<SolidGuideStep, 'cells'> = { cells: model }
  const cut = { ...base, section }
  return [
    { ...base, view: 'front', text: 'Identifica en alzado el contorno exterior y las alturas de la pieza.' },
    { ...base, view: 'top', text: 'Sigue en planta el ancho y la profundidad de la pieza. Localiza los cambios de forma.' },
    { ...base, view: 'left', text: 'Contrasta el perfil con las otras dos vistas para interpretar profundidades y caras de canto.' },
    { ...base, view: from, hidden: true, text: 'Activa las aristas ocultas en la vista perpendicular al corte. Busca los límites interiores representados con trazos discontinuos.' },
    { ...base, view: 'iso', text: `Reconoce el eje ${name}. El plano de corte es perpendicular a ese eje y paralelo a los otros dos.` },
    { ...base, view: 'iso', text: `En Tu pieza activa Corte y selecciona ${name} = ${section.at}. Conserva el lado ${name} ${side} ${section.at}.` },
    { ...cut, view: 'iso', text: 'Compara el volumen restante con la pieza completa. Identifica qué bloques se han retirado.' },
    { ...cut, view: from, text: 'En la vista perpendicular al plano, sigue el contorno de la superficie seccionada.' },
    { ...cut, view: from, text: 'Distingue las zonas rayadas del fondo que se ve por los huecos. Solo se raya el material atravesado por el plano.' },
    { ...cut, view: from, hidden: true, text: 'Comprueba qué aristas quedan detrás del plano. Contrasta los trazos discontinuos con las aristas visibles.' },
    { ...cut, view: 'iso', text: 'Vuelve a Tu pieza y pulsa Comprobar. Contrasta el volumen, la posición del plano y el lado conservado.' },
  ]
}

const addedBuilds: SolidExercise[] = [
  { id: 'bancada-cuatro-alturas', title: 'Bancada de cuatro alturas', level: 'Intermedio', statement: 'Reconstruye la bancada por capas a partir de las tres vistas. Cada escalón ocupa todo el fondo.',
    model: unique([...block(5, 4, 1), ...block(4, 4, 1, [0, 0, 1]), ...block(3, 4, 1, [0, 0, 2]), ...block(1, 4, 1, [0, 0, 3])]) },
  { id: 'pieza-muro-en-l', title: 'Muro en L sobre bancada', level: 'Intermedio', statement: 'Reconstruye el muro en L y deja libre el hueco interior sobre la bancada.',
    model: unique([...block(4, 5, 1), ...block(1, 5, 3, [0, 0, 1]), ...block(4, 1, 3, [0, 0, 1])]) },
  { id: 'pieza-tunel-alto', title: 'Portal alto con dintel', level: 'Avanzado', statement: 'Levanta los dos apoyos y une sus caras superiores con un dintel. Conserva el hueco pasante.',
    model: block(5, 4, 4).filter(([x, , z]) => x === 0 || x === 4 || z >= 3) },
  { id: 'pieza-doble-nervio', title: 'Zócalo con dos nervios', level: 'Intermedio', statement: 'Usa alzado y perfil para distinguir las dos alturas de los nervios y su separación.',
    model: unique([...block(5, 4, 1), ...block(1, 4, 3, [1, 0, 1]), ...block(1, 4, 2, [3, 0, 1])]) },
  { id: 'pieza-escalon-cruzado', title: 'Soporte con escalón cruzado', level: 'Avanzado', statement: 'Identifica el brazo largo de cada nivel y comprueba su orientación con la planta.',
    model: unique([...block(5, 5, 1), ...block(3, 5, 1, [0, 0, 1]), ...block(5, 3, 1, [0, 0, 1]), ...block(2, 2, 2, [0, 0, 2])]) },
]

const addedCuts: SolidExercise[] = [
  { id: 'corte-escalonado-z', title: 'Corte del apoyo escalonado', level: 'Intermedio', statement: 'Secciona el apoyo por Z = 2 y conserva Z < 2.',
    model: unique([...block(5, 4, 1), ...block(3, 4, 3, [0, 0, 1]), ...block(4, 2, 1, [0, 0, 1])]), section: { axis: 2, at: 2, keep: 'low' } },
  { id: 'corte-canal-en-u', title: 'Corte horizontal de un canal', level: 'Intermedio', statement: 'Corta el canal abierto por Z = 2. Conserva la parte inferior y compara el rayado de los dos muros.',
    model: block(5, 5, 4).filter(([x, , z]) => z === 0 || x === 0 || x === 4), section: { axis: 2, at: 2, keep: 'low' } },
  { id: 'corte-pozo-lateral', title: 'Corte lateral de un pozo rectangular', level: 'Avanzado', statement: 'Corta por X = 3 y conserva X ≥ 3 para abrir el pozo al perfil izquierdo.',
    model: block(6, 5, 4).filter(([x, y, z]) => !(x >= 1 && x < 5 && y >= 1 && y < 4 && z >= 1)), section: { axis: 0, at: 3, keep: 'high' } },
  { id: 'corte-conducto-doble', title: 'Corte longitudinal con dos conductos', level: 'Avanzado', statement: 'Secciona por Y = 2 y conserva Y < 2. Comprueba los dos huecos pasantes.',
    model: block(5, 5, 5).filter(([, y, z]) => !((y === 1 || y === 2) && (z === 1 || z === 3))), section: { axis: 1, at: 2, keep: 'low' } },
  { id: 'corte-dintel-retranqueado', title: 'Corte de un dintel con retranqueo', level: 'Avanzado', statement: 'Secciona por Y = 3, conserva Y < 3 y distingue el vano inferior del retranqueo superior.',
    model: block(6, 5, 4).filter(([x, y, z]) => !((x >= 2 && x < 4 && z < 2) || (y >= 3 && z === 3))), section: { axis: 1, at: 3, keep: 'low' } },
]

function mounted(kind:SolidKind,cell:Cell,turn=0):Placement {
  return {kind,cell,turn,axis:2,color:colorValues[0]}
}

const assemblies: SolidExercise[] = [
  { id:'rampa-doble',title:'Rampas enfrentadas',level:'Intermedio',
    statement:'Construye una base de tres módulos por uno. Sobre sus extremos coloca dos cuñas que asciendan hacia el centro. Usa el plano XY y gira la segunda cuña con R.',
    model:block(3,1,1),shapes:[mounted('wedge',[0,0,1]),mounted('wedge',[2,0,1],2)] },
  { id:'poste-de-centrado',title:'Poste de centrado',level:'Básico',
    statement:'Construye una placa cuadrada de tres por tres módulos. En su centro monta un cilindro vertical y remátalo con un cono del mismo diámetro. Identifica en planta el eje común.',
    model:block(3,3,1),shapes:[mounted('cylinder',[1,1,1]),mounted('cone',[1,1,2])] },
  { id:'placa-con-casquillos',title:'Placa con tres casquillos',level:'Avanzado',
    statement:'Construye una placa de cinco por tres módulos. En la fila central coloca un tubo en cada extremo y un prisma hexagonal en el centro. Compara los huecos en planta y la altura común en alzado.',
    model:block(5,3,1),shapes:[mounted('tube',[0,1,1]),mounted('hex',[2,1,1]),mounted('tube',[4,1,1])] },
]

function guidedExercise(task:SolidExercise):SolidExercise {
  if(task.guide)return task
  if(task.section)return {...task,guide:sectionGuide(task.model,task.section)}
  const guide=constructionGuide(task.model)
  const shapes:Placement[]=[]
  for(const shape of task.shapes??[]){
    shapes.push(shape)
    const orientation=shape.kind==='wedge' ? `Gira la cuña a ${shape.turn*90}°` : 'Mantén el eje Z'
    guide.push({view:'iso',cells:task.model,shapes:[...shapes],
      text:`Selecciona ${solids[shape.kind]} en el plano XY, capa Z = ${shape.cell[2]}. ${orientation} y coloca la figura en X = ${shape.cell[0]}, Y = ${shape.cell[1]}.`})
  }
  return {...task,guide}
}

const catalog: SolidExercise[] = [
  ...assemblies,
  {
    id: 'escalon', title: 'Pieza escalonada', level: 'Básico',
    statement: 'Reconstruye la pieza a partir del alzado y la planta. Las dos alturas se mantienen constantes en toda la profundidad.',
    model: unique([...block(4, 2, 1), ...block(2, 2, 1, [0, 0, 1])]),
  },
  {
    id: 'soporte', title: 'Soporte en L con nervio', level: 'Intermedio',
    statement: 'Usa el perfil para colocar el nervio. Comprueba en planta a qué extremo de la base llega.',
    model: unique([...block(4, 3, 1), ...block(4, 1, 3, [0, 0, 1]), ...block(1, 2, 1, [0, 1, 1])]),
  },
  {
    id: 'puente', title: 'Puente con paso inferior', level: 'Intermedio',
    statement: 'Mantén libre el paso de dos módulos entre los apoyos. Activa las aristas ocultas para comprobar la altura del dintel.',
    model: unique([...block(1, 3, 3), ...block(1, 3, 3, [3, 0, 0]), ...block(2, 3, 1, [1, 0, 2])]),
  },
  {
    id: 'corte-vertical', title: 'Corte longitudinal de un bloque perforado', level: 'Intermedio',
    statement: 'Localiza el conducto longitudinal con las aristas ocultas. Realiza el corte por Y = 2 y conserva Y < 2 para mostrar el conducto en alzado.',
    model: block(5, 4, 4).filter(([, y, z]) => !(y >= 1 && y <= 2 && z >= 1 && z <= 2)),
    section: { axis: 1, at: 2, keep: 'low' },
  },
  {
    id: 'corte-horizontal', title: 'Sección horizontal de un alojamiento', level: 'Avanzado',
    statement: 'Localiza el alojamiento en las vistas. Corta a la cota Z = 2 conservando la parte inferior y observa en planta qué zonas se rayan.',
    model: block(5, 5, 4).filter(([x, y, z]) => !(x >= 1 && x <= 3 && y >= 1 && y <= 3 && z >= 1)),
    section: { axis: 2, at: 2, keep: 'low' },
  },
  {
    id: 'corte-perfil', title: 'Corte transversal de una pieza con rebaje', level: 'Avanzado',
    statement: 'Distingue el paso inferior del rebaje superior. Corta por X = 3, conserva X ≥ 3 y comprueba la sección en el perfil y la isométrica.',
    model: block(6, 4, 4).filter(([x, y, z]) => !((y === 1 && z === 1) || (x >= 2 && y >= 2 && z >= 3))),
    section: { axis: 0, at: 3, keep: 'high' },
  },
  ...addedBuilds.map(task => ({ ...task, guide: constructionGuide(task.model) })),
  ...addedCuts.map(task => ({ ...task, guide: sectionGuide(task.model, task.section!) })),
  ...advancedIsometricModels.map(({ id, title, task, model }): SolidExercise => ({
    id, title, level: 'Avanzado',
    statement: `Reconstruye la pieza a partir del alzado, la planta y el perfil. ${task}`,
    model, guide: constructionGuide(model),
  })),
]

export const solidExercises = catalog.map(guidedExercise)
