import { block, type Cell } from '../domain/solid'

type IsometricModel = {
  id: string
  title: string
  task: string
  model: Cell[]
  scale: [number, number]
}

function sculpt(width: number, depth: number, height: number, remove: (cell: Cell) => boolean): Cell[] {
  return block(width, depth, height).filter(cell => !remove(cell))
}

export const advancedIsometricModels: IsometricModel[] = [
  {
    id: 'isometrica-puente-vanos-desplazados', title: 'Viaducto de dos vanos desalineados', scale: [3, 2],
    task: 'Distingue los dos vanos que atraviesan la profundidad. Tienen alturas diferentes y uno sube un módulo en el último tramo.',
    model: sculpt(6, 5, 5, ([x, y, z]) => (x === 1 && z >= 1 && z <= 2) ||
      (x >= 3 && x <= 4 && z >= Number(y >= 3) && z < 3 + Number(y >= 3))),
  },
  {
    id: 'isometrica-cruce-conductos', title: 'Bloque con conductos que se cruzan', scale: [1, 1],
    task: 'Reconstruye dos perforaciones perpendiculares y comprueba en qué nivel se comunican.',
    model: sculpt(5, 6, 5, ([x, y, z]) => (y >= 2 && y <= 3 && z >= 1 && z <= 2) ||
      (x >= 1 && x <= 2 && z >= 2 && z <= 3)),
  },
  {
    id: 'isometrica-canal-quebrado', title: 'Canal abierto con doble quiebro', scale: [4, 3],
    task: 'Sigue en planta el canal quebrado. Comprueba en alzado y perfil el cambio de profundidad de su fondo.',
    model: sculpt(6, 6, 4, ([x, y, z]) => (y === 1 && x <= 2 && z >= 2) ||
      (x >= 2 && x <= 3 && y >= 1 && y <= 4 && z >= 2) || (y === 4 && x >= 3 && z >= 1)),
  },
  {
    id: 'isometrica-dos-contrahuellas', title: 'Escaleras opuestas con rellano compartido', scale: [2, 1],
    task: 'Reconoce el rellano que comunica los dos tramos. Las escaleras suben desde caras opuestas y se cruzan con un paso a ras de base.',
    model: sculpt(6, 5, 5, ([x, y, z]) => (y < 2 && z > Math.min(x, 4)) ||
      (y > 2 && z > Math.min(5 - x, 4)) || (x === 3 && z === 0)),
  },
  {
    id: 'isometrica-caras-ajedrezadas', title: 'Pedestal con cuatro muescas alternadas', scale: [2, 3],
    task: 'Traslada a las caras correspondientes las cuatro muescas. Las dos más altas y las dos más bajas no están alineadas en planta.',
    model: sculpt(6, 6, 5, ([x, y, z]) => (x <= 1 && y >= 3 && y <= 4 && z >= 3) ||
      (x >= 4 && y >= 1 && y <= 2 && z >= 3) || (y === 0 && x >= 1 && x <= 2 && z <= 1) ||
      (y === 5 && x >= 3 && x <= 4 && z <= 1)),
  },
  {
    id: 'isometrica-esquina-piramidal', title: 'Torre maclada de escalones perimetrales', scale: [3, 2],
    task: 'Localiza el retranqueo de cada nivel en dos direcciones y conserva la ventana horizontal del tramo intermedio.',
    model: sculpt(6, 6, 6, ([x, y, z]) => (z >= 2 && (x === 0 || y === 5)) ||
      (z >= 4 && (x >= 4 || y <= 1)) || (z === 5 && (x === 1 || y === 4)) ||
      (z === 2 && y === 2)),
  },
  {
    id: 'isometrica-aerador-ventanas', title: 'Torre con ventanas alternas en dos fachadas', scale: [1, 1],
    task: 'Interpreta las ventanas superpuestas y las aberturas laterales que comunican con ellas.',
    model: sculpt(5, 5, 6, ([x, y, z]) => (z === 1 && x >= 1 && x <= 2) ||
      (z === 3 && x >= 2 && x <= 3) || (y === 2 && (z <= 2 || z >= 4) && z < 5)),
  },
  {
    id: 'isometrica-mordaza-bifurcada', title: 'Mordaza bifurcada con gargantas a dos cotas', scale: [4, 3],
    task: 'Diferencia la horquilla abierta del alojamiento lateral, que entra por una sola cara.',
    model: sculpt(6, 5, 5, ([x, y, z]) => (x >= 2 && x <= 3 && y >= 2 && z >= 1) ||
      (x <= 2 && y === 0 && z === 2) || (x === 5 && y <= 2 && z >= 3) ||
      (x === 4 && y >= 3 && z === 4)),
  },
  {
    id: 'isometrica-anillo-rectangular', title: 'Marco escalonado con abertura descentrada', scale: [1, 2],
    task: 'Dibuja el hueco vertical descentrado y distingue el escalón interior del rebaje exterior continuo.',
    model: sculpt(6, 6, 4, ([x, y, z]) => (x >= 2 && x <= 3 && y >= 1 && y <= 3) ||
      (z >= 2 && x >= 1 && x <= 4 && y >= 1 && y <= 3) ||
      (z === 3 && y === 5)),
  },
  {
    id: 'isometrica-placa-puertos', title: 'Placa con tres alojamientos y salida lateral', scale: [3, 2],
    task: 'Separa los tres alojamientos de la cara superior. Solo el central se comunica con la salida lateral.',
    model: sculpt(6, 6, 4, ([x, y, z]) => (z >= 2 && ((y >= 2 && y <= 3 && [1, 3].includes(x)) || (x === 4 && y === 4))) ||
      (x === 3 && y <= 2 && z === 2)),
  },
  {
    id: 'isometrica-celosia-tres-vanos', title: 'Celosía tridimensional de tres vanos', scale: [2, 1],
    task: 'Identifica dos vanos en fachadas opuestas y un tercero paralelo al eje vertical. Presta atención al cruce de sus aristas.',
    model: sculpt(6, 5, 6, ([x, y, z]) => (x >= 2 && x <= 3 && z === 1) ||
      (y >= 1 && y <= 3 && z === 4) || (x === 1 && y === 2)),
  },
  {
    id: 'isometrica-pozo-ciegos-opuestos', title: 'Matriz con pozos ciegos opuestos', scale: [4, 3],
    task: 'Compara la profundidad de los dos pozos: uno abre por arriba y otro por abajo. Un rebaje lateral permite distinguir los extremos.',
    model: sculpt(5, 6, 5, ([x, y, z]) => (x >= 1 && x <= 2 && y >= 1 && y <= 2 && z >= 2) ||
      (x >= 2 && x <= 3 && y >= 3 && y <= 4 && z <= 1) ||
      (y === 5 && x >= 3 && z >= 3)),
  },
  {
    id: 'isometrica-tunel-en-ele', title: 'Conducto acodado con bocas en caras contiguas', scale: [1, 1],
    task: 'Sitúa el codo que une las dos bocas a media altura. Distingue el resalte superior del trayecto interior.',
    model: sculpt(6, 6, 5, ([x, y, z]) => (z >= 1 && z <= 2 && x >= 1 && x <= 2 && y >= 2) ||
      (z >= 1 && z <= 2 && y >= 2 && y <= 3 && x >= 1) || (z === 4 && (x === 5 || y === 0))),
  },
  {
    id: 'isometrica-castillete-voladizo', title: 'Castillete con voladizo y contrafuerte', scale: [2, 3],
    task: 'Construye el vuelo superior y conserva el vacío bajo él. El contrafuerte une el vuelo a la base por un extremo.',
    model: sculpt(6, 5, 5, ([x, y, z]) => (z === 0 && x === 5) ||
      (z >= 1 && z <= 3 && x >= 2 + Number(y === 0) && (x >= 4 || y >= 1)) ||
      (z >= 1 && z <= 3 && y >= 3 && x === 1) || (z === 4 && y === 4)),
  },
  {
    id: 'isometrica-galeria-escalonada', title: 'Galería con techo a dos niveles y respiradero', scale: [3, 2],
    task: 'Lee el cambio de altura del techo interior y sitúa el respiradero vertical que comunica con la galería.',
    model: sculpt(6, 5, 6, ([x, y, z]) => (y >= 1 && y <= 3 && z >= 1 && z <= (x <= 2 ? 2 : 3)) ||
      (x === 4 && y === 2 && z >= 4) || (x <= 1 && y === 0 && z >= 4)),
  },
  {
    id: 'isometrica-zocalo-ventana-suelo', title: 'Zócalo con paso inferior en zigzag', scale: [1, 2],
    task: 'Reconstruye el paso abierto por la base. En las vistas distingue su doble quiebro de las terrazas superiores.',
    model: sculpt(6, 6, 5, ([x, y, z]) => (z <= 1 && ((x <= 2 && y === 1) ||
      (x >= 2 && x <= 3 && y >= 1 && y <= 4) || (x >= 3 && y === 4))) ||
      (z === 4 && (x <= 1 || y >= 4)) || (z === 3 && x === 0 && y >= 4)),
  },
  {
    id: 'isometrica-columna-balcon-cruzado', title: 'Columna con balcones cruzados y ranura', scale: [2, 1],
    task: 'Identifica qué dos caras soportan cada balcón y en qué cota la ranura atraviesa la columna.',
    model: sculpt(6, 6, 6, ([x, y, z]) => (z !== 2 && z !== 4 && (x < 2 || x > 3 || y < 2 || y > 3)) ||
      (z === 2 && (y < 1 || y > 4)) || (z === 4 && (x < 1 || x > 4)) || (z === 3 && x === 2)),
  },
  {
    id: 'isometrica-matriz-tres-cruces', title: 'Matriz con perforaciones en los tres ejes', scale: [4, 3],
    task: 'Sigue cada perforación desde sus dos bocas. Determina cuáles se cruzan y cuáles están a distinta altura.',
    model: sculpt(6, 6, 6, ([x, y, z]) => (x >= 2 && x <= 3 && y >= 3 && y <= 4) ||
      (y >= 2 && y <= 3 && z >= 1 && z <= 2) || (x >= 1 && x <= 2 && z >= 3 && z <= 4)),
  },
  {
    id: 'isometrica-cabecera-peine', title: 'Cabecera en peine con paso bajo los dientes', scale: [3, 2],
    task: 'Conserva las tres separaciones del peine. Usa el perfil para colocar el paso continuo bajo sus arranques.',
    model: sculpt(6, 6, 5, ([x, y, z]) => (y >= 2 && x % 2 === 1 && z >= (y >= 4 ? 1 : 2)) ||
      (y === 1 && z === 1) || (y === 0 && z === 4)),
  },
  {
    id: 'isometrica-carcasa-en-voluta', title: 'Carcasa con canal perimetral en espiral', scale: [1, 1],
    task: 'Sigue el canal desde su boca hasta el extremo ciego. El pozo terminal está un módulo más abajo que el resto del fondo.',
    model: sculpt(6, 6, 5, ([x, y, z]) => (z >= 2 && ((y === 1 && x <= 4) ||
      (x === 4 && y >= 1 && y <= 4) || (y === 4 && x >= 1 && x <= 4) ||
      (x === 1 && y >= 3 && y <= 4) || (y === 3 && x >= 1 && x <= 2))) ||
      (x === 2 && y === 3 && z === 1)),
  },
]
