import PocketBase, { type RecordModel } from 'pocketbase'

// The app is always served from the same origin as PocketBase:
// in production PocketBase serves the built app (pb_public), in dev Vite proxies /api to it.
export const pb = new PocketBase(window.location.origin)
// The SDK cancels a request when an identical one starts; with several widgets loading
// the same data (and React mounting twice in dev), that surfaced as false errors.
pb.autoCancellation(false)

export interface UserRecord extends RecordModel {
  email: string
  name: string
  first_name: string
  last_name: string
  avatar: string
  /** Set by the server only (pb_hooks/members.pb.js). */
  role: 'admin' | 'member' | ''
  /** Dashboard widgets this member hides (keys of WIDGETS in lib/modules.ts). */
  hidden_widgets: string[] | null
}

export interface ModuleRecord extends RecordModel {
  key: string
  enabled: boolean
}

export interface InventoryRecord extends RecordModel {
  name: string
  quantity: number
}

export interface TreasuryRecord extends RecordModel {
  amount: number
  description: string
  date: string
  category: string
}

export interface PlanRecord extends RecordModel {
  title: string
  content: string
  image: string
  type: 'plan' | 'info'
}

export interface DocumentRecord extends RecordModel {
  owner: string
  name: string
  file: string
  type: 'personal' | 'shared'
  size: number
  created: string
}

/** French message for a PocketBase error, including per-field validation errors. */
export function pbErrorMessage(err: unknown, fallback = 'Une erreur est survenue'): string {
  const e = err as { status?: number; isAbort?: boolean; response?: { message?: string; data?: Record<string, { message?: string }> } }
  if (e?.isAbort) return 'Requête annulée.'
  if (e?.status === 0) return 'Serveur injoignable. Vérifiez que aBoard est bien démarré.'
  const fieldErrors = Object.entries(e?.response?.data ?? {})
    .map(([field, v]) => `${field} : ${v?.message ?? 'invalide'}`)
  if (fieldErrors.length) return fieldErrors.join(' · ')
  return e?.response?.message || fallback
}
