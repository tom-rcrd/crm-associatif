import { useEffect, useState } from 'react'
import type { RecordModel } from 'pocketbase'
import { pb } from '@/lib/pocketbase'

const RECORD_ID = 'associationinfo'

interface AssociationRecord extends RecordModel {
  name: string
}

/**
 * The association this installation belongs to (one record, see the `association` migration).
 * Readable without signing in, so the login page can show it; kept live once signed in.
 */
export function useAssociation() {
  const [name, setNameState] = useState('')

  useEffect(() => {
    pb.collection('association').getOne<AssociationRecord>(RECORD_ID)
      .then((r) => setNameState(r.name))
      .catch(() => {})
    if (!pb.authStore.isValid) return
    const sub = pb.collection('association').subscribe<AssociationRecord>(RECORD_ID, (e) => setNameState(e.record.name))
    return () => { sub.then((unsubscribe) => unsubscribe()).catch(() => {}) }
  }, [])

  /** Admins only: the server refuses anyone else. */
  const setName = async (next: string) => {
    const r = await pb.collection('association').update<AssociationRecord>(RECORD_ID, { name: next.trim() })
    setNameState(r.name)
  }

  return { name, setName }
}

/** "aBoard pour Google", or just the brand while no name is set. */
export const forLine = (name: string) => (name ? `pour ${name}` : '')
