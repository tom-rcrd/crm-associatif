import type { RoomRecord } from '@/lib/registry'

/**
 * The floor plans of L'Étage, traced from the drawings of the place (terraces left out).
 * Each shape is a room or a shared space (corridor, toilets, kitchen…); a room is tied to the app's room of the same name ("3", "10"),
 * so the plan shows who occupies it. Coordinates are in the drawing's own units, not metres.
 */

export interface PlanShape {
  key: string
  /** Name of the room in the app; absent for a shared space (corridor, toilets…), drawn but not clickable. */
  room?: string
  /** What the room is for ("Cuisine"), or the passage's name. */
  alias?: string
  /** Surface in m², from the place's own list, when known. */
  area?: number
  points: string
  /** Where its label sits. */
  label: [number, number]
}

export interface FloorPlan {
  floor: number
  viewBox: string
  shapes: PlanShape[]
  /** Low walls and such, drawn filled. */
  walls: { x: number; y: number; width: number; height: number }[]
  /** Words written on the plan ("Entrée"). */
  marks: { text: string; x: number; y: number }[]
}

const rect = (x1: number, y1: number, x2: number, y2: number) => `${x1},${y1} ${x2},${y1} ${x2},${y2} ${x1},${y2}`

export const PLANS: FloorPlan[] = [
  {
    floor: 0,
    viewBox: '0 9 416 501',
    shapes: [
      { key: '3', room: '3', area: 15.8, points: rect(10, 19, 168, 152), label: [89, 85.5] },
      { key: 'sdb', alias: 'Salle de bain', area: 8.5, points: rect(10, 152, 168, 235), label: [89, 193.5] },
      { key: '2', room: '2', area: 16.2, points: rect(10, 235, 168, 368), label: [89, 301.5] },
      { key: '1', room: '1', area: 18.3, points: rect(10, 368, 168, 500), label: [89, 434] },
      { key: '4', room: '4', area: 18.5, points: '168,19 406,19 406,175 258,175 258,62 168,62', label: [332, 97] },
      { key: '5', alias: 'Toilettes', area: 2.5, points: rect(258, 175, 406, 257), label: [332, 216] },
      { key: 'orange', alias: 'Salle chill', area: 10.7, points: rect(258, 257, 406, 375), label: [332, 316] },
      { key: '7', alias: 'Cuisine', area: 10, points: rect(331, 375, 406, 500), label: [368.5, 437.5] },
      { key: 'couloir', alias: 'Couloir', area: 14.9, points: '168,62 258,62 258,375 331,375 331,500 168,500', label: [213, 281] },
    ],
    walls: [],
    marks: [{ text: 'Entrée', x: 290, y: 492 }],
  },
  {
    floor: 1,
    // Drawn taller than the ground floor, though both floors share the same outer walls: brought to the ground
    // floor's frame (same width, height scaled), so both plans have the same size and scale.
    viewBox: '0 9 416 501',
    shapes: [
      { key: '10', room: '10', points: rect(10, 19, 220, 166.7), label: [115, 92.9] },
      { key: '11', room: '11', points: rect(220, 19, 406, 166.7), label: [313, 92.9] },
      { key: '12', alias: 'Toilettes', points: rect(257, 166.7, 406, 207.1), label: [331.5, 186.9] },
      { key: 'mini-couloir', alias: 'Mini couloir', points: '10,166.7 257,166.7 257,353.1 208,353.1 208,207.1 10,207.1', label: [109, 186.9] },
      { key: '9A', room: '5', points: rect(10, 207.1, 208, 353.1), label: [109, 280.1] },
      { key: '9B', room: '6', points: rect(257, 207.1, 406, 353.1), label: [331.5, 280.1] },
      { key: '8', alias: 'Commun', points: rect(10, 353.1, 406, 500), label: [121, 426.6] },
    ],
    walls: [{ x: 232, y: 418.4, width: 11, height: 81.6 }],
    marks: [{ text: 'Escaliers', x: 355, y: 492 }],
  },
]

/** "Pièce 7", "pièce 7" and "7" are the same room. */
const norm = (name: string) => name.trim().toLowerCase().replace(/^pi[eè]ce\s+/, '')

/** The app's room a shape stands for, whatever its floor in the app. */
export const roomForShape = (rooms: RoomRecord[], shape: PlanShape) =>
  shape.room ? rooms.find((r) => norm(r.name) === norm(shape.room!)) : undefined

/** The shape a room is drawn as, on any plan, with that plan's floor. */
export const shapeForRoom = (room: Pick<RoomRecord, 'name'>) => {
  for (const plan of PLANS) {
    const shape = plan.shapes.find((s) => s.room && norm(s.room) === norm(room.name))
    if (shape) return { plan, shape }
  }
  return undefined
}

export const areaLabel = (m2: number) => `${m2.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} m²`
