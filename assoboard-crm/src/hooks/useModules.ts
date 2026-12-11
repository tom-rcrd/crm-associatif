import { useEffect, useState } from 'react'
import { pb, type ModuleRecord } from '@/lib/pocketbase'
import type { ToolKey } from '@/lib/modules'

/**
 * The association's tools and whether each is on. Kept live: when an admin switches a tool, every
 * member's sidebar follows. `enabled` is undefined until loaded, so nothing flickers in and out.
 */
export function useModules() {
  const [records, setRecords] = useState<ModuleRecord[] | null>(null)

  useEffect(() => {
    pb.collection('modules').getFullList<ModuleRecord>()
      .then(setRecords)
      .catch(() => setRecords([]))
    const sub = pb.collection('modules').subscribe<ModuleRecord>('*', (e) =>
      setRecords((list) => (list ?? []).map((r) => (r.id === e.record.id ? e.record : r)))
    )
    return () => { sub.then((unsubscribe) => unsubscribe()).catch(() => {}) }
  }, [])

  const isOn = (key: ToolKey) => !!records?.find((r) => r.key === key)?.enabled

  /** Admins only: the server refuses anyone else. */
  const setOn = async (key: ToolKey, enabled: boolean) => {
    const record = records?.find((r) => r.key === key)
    if (!record) return
    const updated = await pb.collection('modules').update<ModuleRecord>(record.id, { enabled })
    setRecords((list) => (list ?? []).map((r) => (r.id === updated.id ? updated : r)))
  }

  return { loaded: records !== null, isOn, setOn }
}
