import { useCallback, useEffect, useState } from 'react'
import { pb, pbErrorMessage } from '@/lib/pocketbase'

export interface Account {
  id: string
  name: string
  role: 'admin' | 'member'
  /** Sent to admins only. */
  email?: string
}

/**
 * The accounts that sign in to aBoard (the bureau), from /api/aboard/members (pb_hooks/members.pb.js).
 * Not the association's members: those are records of the register (useRegistry). Null while loading.
 */
export function useAccounts() {
  const [accounts, setAccounts] = useState<Account[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    pb.send<unknown>('/api/aboard/members', {})
      .then((data) => {
        if (Array.isArray(data)) return setAccounts(data as Account[])
        // Anything but a list is reported, not drawn.
        setAccounts([])
        setError(`Réponse inattendue du serveur : ${JSON.stringify(data).slice(0, 200)}`)
      })
      .catch((err) => {
        setAccounts([])
        setError(pbErrorMessage(err, 'Impossible de charger les comptes'))
      })
  }, [])

  /** Admins only (the server refuses anyone else and always keeps one admin). */
  const setRole = useCallback(async (id: string, role: Account['role']) => {
    await pb.send(`/api/aboard/members/${id}/role`, { method: 'POST', body: { role } })
    setAccounts((list) => list?.map((m) => (m.id === id ? { ...m, role } : m)) ?? null)
  }, [])

  /** Admins only: creates the account with the password the admin will hand over. */
  const addAccount = useCallback(async (member: { firstName: string; lastName: string; email: string; password: string }) => {
    const created = await pb.send<Account>('/api/aboard/members', { method: 'POST', body: member })
    setAccounts((list) => [...(list ?? []), created])
    return created
  }, [])

  return { accounts, error, setRole, addAccount }
}
