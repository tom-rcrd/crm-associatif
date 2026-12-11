import { useCallback, useEffect, useState } from 'react'
import { pb, pbErrorMessage } from '@/lib/pocketbase'

export interface Member {
  id: string
  name: string
  role: 'admin' | 'member'
  /** Sent to admins only. */
  email?: string
}

/**
 * The association's members, from /api/aboard/members (pb_hooks/members.pb.js). One source for the
 * Members page and the count on the dashboard, so both always agree. `members` is null while loading.
 */
export function useMembers() {
  const [members, setMembers] = useState<Member[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    pb.send<unknown>('/api/aboard/members', {})
      .then((data) => {
        if (Array.isArray(data)) return setMembers(data as Member[])
        // Anything but a list is reported, not drawn.
        setMembers([])
        setError(`Réponse inattendue du serveur : ${JSON.stringify(data).slice(0, 200)}`)
      })
      .catch((err) => {
        setMembers([])
        setError(pbErrorMessage(err, 'Impossible de charger les membres'))
      })
  }, [])

  /** Admins only (the server refuses anyone else and always keeps one admin). */
  const setRole = useCallback(async (id: string, role: Member['role']) => {
    await pb.send(`/api/aboard/members/${id}/role`, { method: 'POST', body: { role } })
    setMembers((list) => list?.map((m) => (m.id === id ? { ...m, role } : m)) ?? null)
  }, [])

  return { members, error, setRole }
}
