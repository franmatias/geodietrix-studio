import type { Coordinates, SpatialCoordinates } from './project'

type Edge = [Coordinates, Coordinates]
type PlacedFace = { index: number; outline: Coordinates[]; hinge?: string }
type Net = { faces: Coordinates[][]; cuts: Edge[]; folds: Edge[] }

const subtract = (a: SpatialCoordinates,b: SpatialCoordinates): SpatialCoordinates => [a[0]-b[0],a[1]-b[1],a[2]-b[2]]
const cross3 = ([x,y,z]: SpatialCoordinates,[a,b,c]: SpatialCoordinates): SpatialCoordinates =>
  [y*c-z*b,z*a-x*c,x*b-y*a]
const dot3 = (a: SpatialCoordinates,b: SpatialCoordinates) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
const unit = (vector: SpatialCoordinates): SpatialCoordinates => {
  const length = Math.hypot(...vector)
  return [vector[0]/length,vector[1]/length,vector[2]/length]
}
const edgeKey = (a: number,b: number) => a<b ? `${a}/${b}` : `${b}/${a}`

function flatten(face: SpatialCoordinates[], from: SpatialCoordinates, to: SpatialCoordinates): Coordinates[] {
  const x = unit(subtract(to,from))
  const normal = unit(cross3(subtract(face[1],face[0]),subtract(face[2],face[0])))
  const y = cross3(normal,x)
  return face.map(vertex => {
    const position = subtract(vertex,from)
    return [dot3(position,x),dot3(position,y)]
  })
}

function side([a,b]: Edge, polygon: Coordinates[]) {
  const edgeX = b[0]-a[0], edgeY = b[1]-a[1]
  return Math.sign(polygon.reduce((sum,[x,y])=>sum+edgeX*(y-a[1])-edgeY*(x-a[0]),0))
}

function overlaps(first: Coordinates[], second: Coordinates[], tolerance: number) {
  // A shared edge or vertex is allowed. Only a positive area intersection blocks placement.
  return ![first,second].some(polygon=>polygon.some((a,i)=>{
    const b = polygon[(i+1)%polygon.length]
    const axisX = a[1]-b[1], axisY = b[0]-a[0]
    const project = ([x,y]: Coordinates) => x*axisX+y*axisY
    const f = first.map(project), s = second.map(project)
    const slack = tolerance*Math.hypot(axisX,axisY)
    return Math.max(...f)<=Math.min(...s)+slack || Math.max(...s)<=Math.min(...f)+slack
  }))
}

export function polyhedronNet(faces: SpatialCoordinates[][]): Net | null {
  if (!faces.length) return null
  const indices = new Map<string,number>()
  const vertices = faces.map(face=>face.map(point=>{
    const key = point.join(',')
    if (!indices.has(key)) indices.set(key,indices.size)
    return indices.get(key)!
  }))
  const adjacency = new Map<string, number[]>()
  const faceEdges = vertices.map((face,index)=>face.map((from,i)=>{
    const key = edgeKey(from,face[(i+1)%face.length])
    const participants = adjacency.get(key) ?? []
    participants.push(index)
    adjacency.set(key,participants)
    return key
  }))
  if ([...adjacency.values()].some(list=>list.length!==2)) return null
  const root = flatten(faces[0],faces[0][0],faces[0][1])
  const tolerance = Math.hypot(...root[1])*1e-8
  const placed: PlacedFace[] = [{index:0,outline:root}]
  const occupied = new Set([0])
  let explored = 0
  function extend(): boolean {
    if (placed.length === faces.length) return true
    if (++explored > 5000) return false
    for (const parent of placed.slice()) {
      for (const [edgeIndex,key] of faceEdges[parent.index].entries()) {
        const index = adjacency.get(key)!.find(face=>face!==parent.index)!
        if (occupied.has(index)) continue
        const next = (edgeIndex+1)%parent.outline.length
        const a = vertices[index].indexOf(vertices[parent.index][edgeIndex])
        const b = vertices[index].indexOf(vertices[parent.index][next])
        const local = flatten(faces[index],faces[index][a],faces[index][b])
        const hinge: Edge = [parent.outline[edgeIndex], parent.outline[next]]
        const [start,end] = hinge
        const length = local[b][0]
        const x = (end[0]-start[0])/length, y = (end[1]-start[1])/length
        const sign = -side(hinge,parent.outline)*side([[0,0],[length,0]],local)
        const outline = local.map(([u,v]): Coordinates=>[start[0]+x*u-y*v*sign,start[1]+y*u+x*v*sign])
        if (placed.some(face=>overlaps(outline,face.outline,tolerance))) continue
        placed.push({index,outline,hinge:key})
        occupied.add(index)
        if (extend()) return true
        occupied.delete(index)
        placed.pop()
      }
    }
    return false
  }
  if (!extend()) return null
  const hingeKeys = new Set(placed.flatMap(face=>face.hinge ? [face.hinge] : []))
  const cuts: Edge[] = []
  const folds = new Map<string,Edge>()
  for (const {index,outline} of placed) faceEdges[index].forEach((key,i)=>{
    const edge: Edge = [outline[i],outline[(i+1)%outline.length]]
    if (hingeKeys.has(key)) folds.set(key,edge)
    else cuts.push(edge)
  })
  return {faces:placed.map(face=>face.outline),cuts,folds:[...folds.values()]}
}
