import { useCallback, useEffect, useState } from 'react'
import type { RecordSubscription } from 'pocketbase'
import { pb, pbErrorMessage } from '@/lib/pocketbase'
import { byRoomName, type MemberFields, type MemberRecord, type RoomRecord } from '@/lib/registry'

const byName = (a: MemberRecord, b: MemberRecord) => a.name.localeCompare(b.name, 'fr')

/** Applies a realtime event to a list, kept in order. */
function follow<T extends { id: string }>(order: (a: T, b: T) => number) {
  return (e: RecordSubscription<T>) => (list: T[] | null) => {
    const rest = (list ?? []).filter((r) => r.id !== e.record.id)
    return e.action === 'delete' ? rest : [...rest, e.record].sort(order)
  }
}

/**
 * The register: members and rooms, kept live (what another member of the bureau changes shows up at
 * once). Both lists are null while loading. One source for the Members and Rooms pages and the
 * dashboard, so they always agree.
 */
export function useRegistry() {
  const [members, setMembers] = useState<MemberRecord[] | null>(null)
  const [rooms, setRooms] = useState<RoomRecord[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const fail = (err: unknown) => setError(pbErrorMessage(err, 'Impossible de charger les membres'))
    pb.collection('members').getFullList<MemberRecord>({ sort: 'name' })
      .then((list) => setMembers(list.sort(byName)))
      .catch((err) => { setMembers([]); fail(err) })
    pb.collection('rooms').getFullList<RoomRecord>()
      .then((list) => setRooms(list.sort(byRoomName)))
      .catch((err) => { setRooms([]); fail(err) })

    const onMember = follow<MemberRecord>(byName)
    const onRoom = follow<RoomRecord>(byRoomName)
    const subs = [
      pb.collection('members').subscribe<MemberRecord>('*', (e) => setMembers(onMember(e))),
      pb.collection('rooms').subscribe<RoomRecord>('*', (e) => setRooms(onRoom(e))),
    ]
    return () => { subs.forEach((s) => s.then((unsubscribe) => unsubscribe()).catch(() => {})) }
  }, [])

  // Each change is applied as soon as the server confirms it; the realtime event that follows
  // finds the list already up to date.
  const saveMember = useCallback(async (fields: MemberFields, id?: string) => {
    const record = id
      ? await pb.collection('members').update<MemberRecord>(id, fields)
      : await pb.collection('members').create<MemberRecord>(fields)
    setMembers(follow<MemberRecord>(byName)({ action: id ? 'update' : 'create', record }))
    return record
  }, [])

  /** Admins only (the server refuses anyone else). Leaving members are archived instead. */
  const deleteMember = useCallback(async (id: string) => {
    await pb.collection('members').delete(id)
    setMembers((list) => list?.filter((m) => m.id !== id) ?? null)
  }, [])

  const saveRoom = useCallback(async (fields: { name?: string; floor?: number; length?: number; width?: number; notes?: string }, id?: string) => {
    const record = id
      ? await pb.collection('rooms').update<RoomRecord>(id, fields)
      : await pb.collection('rooms').create<RoomRecord>(fields)
    setRooms(follow<RoomRecord>(byRoomName)({ action: id ? 'update' : 'create', record }))
    return record
  }, [])

  /** Admins only. */
  const deleteRoom = useCallback(async (id: string) => {
    await pb.collection('rooms').delete(id)
    setRooms((list) => list?.filter((r) => r.id !== id) ?? null)
  }, [])

  return { members, rooms, error, saveMember, deleteMember, saveRoom, deleteRoom }
}
