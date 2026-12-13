import type { RecordModel } from 'pocketbase'

/**
 * The association's register (collections `members` and `rooms`, migration 1797100002): who the
 * members are, the room each occupies, their role, dates, dues and the papers they hand in.
 * A member is not an account: most members never sign in to aBoard.
 */

export const KINDS = { person: 'Personne', association: 'Association', company: 'Entreprise', other: 'Autre' } as const
export type Kind = keyof typeof KINDS

export const OFFICES = {
  president: 'Président·e',
  vice_president: 'Vice-président·e',
  treasurer: 'Trésorier·e',
  vice_treasurer: 'Trésorier·e adjoint·e',
  secretary: 'Secrétaire',
  vice_secretary: 'Secrétaire adjoint·e',
  board: 'Membre du CA',
} as const
export type Office = keyof typeof OFFICES

export const DUES = { paid: 'À jour', due: 'À régler', exempt: 'Exonéré' } as const
export type Dues = keyof typeof DUES

export type PaperState = 'todo' | 'sent' | 'done' | 'returned'

/** The papers each occupant gives or signs, and what each state means for that paper. */
export const PAPERS = [
  { key: 'deposit', label: 'Chèque de caution', states: { todo: 'À fournir', sent: 'Demandé', done: 'Reçu', returned: 'Rendu' } },
  { key: 'rules', label: 'Règlement intérieur', states: { todo: 'À donner', sent: 'Remis', done: 'Signé' } },
  { key: 'agreement', label: 'Convention d’occupation', states: { todo: 'À préparer', sent: 'Envoyée', done: 'Signée' } },
] as const satisfies readonly { key: string; label: string; states: Partial<Record<PaperState, string>> }[]
export type PaperKey = typeof PAPERS[number]['key']

export interface RoomRecord extends RecordModel {
  name: string
  /** 0 the ground floor, 1 the first floor, -1 a basement. */
  floor: number
  /** Length and width in metres, 0 when not given. */
  length: number
  width: number
  notes: string
}

const metres = (n: number) => n.toLocaleString('fr-FR', { maximumFractionDigits: 2 })

/** "4 × 3,2 m · 12,8 m²", or '' while the size is not given. */
export const sizeLabel = (room: Pick<RoomRecord, 'length' | 'width'>) =>
  room.length > 0 && room.width > 0
    ? `${metres(room.length)} × ${metres(room.width)} m · ${metres(room.length * room.width)} m²`
    : ''

/** Floors offered when placing a room, from the basement up. */
export const FLOORS = [0, 1]

export const floorLabel = (floor: number) =>
  floor === 0 ? 'Rez-de-chaussée' : floor === 1 ? '1er étage' : floor > 1 ? `${floor}e étage` : floor === -1 ? 'Sous-sol' : `Sous-sol ${-floor}`

/** A member's own fields, as the member form edits them. */
export interface MemberFields {
  kind: Kind | ''
  name: string
  contact_name: string
  email: string
  phone: string
  /** Id of the room, or '' when the member occupies none. */
  room: string
  office: Office | ''
  joined_on: string
  left_on: string
  dues: Dues | ''
  dues_amount: number
  deposit: PaperState | ''
  rules: PaperState | ''
  agreement: PaperState | ''
  notes: string
  archived: boolean
}

export type MemberRecord = RecordModel & MemberFields

export const EMPTY_MEMBER: MemberFields = {
  kind: 'person',
  name: '',
  contact_name: '',
  email: '',
  phone: '',
  room: '',
  office: '',
  joined_on: '',
  left_on: '',
  dues: '',
  dues_amount: 0,
  deposit: '',
  rules: '',
  agreement: '',
  notes: '',
  archived: false,
}

/** A PocketBase date ("2026-12-11 12:00:00.000Z") as a date field's value ("2026-12-11"). */
export const toDay = (value: string) => value.slice(0, 10)

/** A date field's value as a PocketBase date. Noon UTC, so no time zone moves it to another day. */
export const fromDay = (day: string) => (day ? `${day} 12:00:00.000Z` : '')

export const today = () => new Date().toISOString().slice(0, 10)

export const formatDay = (value: string) =>
  value ? new Date(`${toDay(value)}T12:00:00Z`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) : ''

/** Rooms floor by floor from the bottom, then in a natural order: "2" before "10", names after numbers. */
export const byRoomName = (a: RoomRecord, b: RoomRecord) =>
  (a.floor ?? 0) - (b.floor ?? 0) || a.name.localeCompare(b.name, 'fr', { numeric: true })

/** "Pièce 7" for a number, the name itself otherwise ("Atelier"). */
export const roomLabel = (room: RoomRecord | undefined) => (room ? (/^\d/.test(room.name) ? `Pièce ${room.name}` : room.name) : '')
