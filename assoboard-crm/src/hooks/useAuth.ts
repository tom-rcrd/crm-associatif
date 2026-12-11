import { useState, useEffect } from 'react'
import { pb, type UserRecord } from '../lib/pocketbase'

export interface AuthUser {
  id: string
  email?: string
  firstName: string
  lastName: string
  displayName: string
  avatar?: string
  /** Admins switch the association's tools on and off and name other admins. */
  isAdmin: boolean
  /** Dashboard widgets this member hides. */
  hiddenWidgets: string[]
}

const formatUser = (record: UserRecord): AuthUser => ({
  id: record.id,
  email: record.email,
  firstName: record.first_name ?? '',
  lastName: record.last_name ?? '',
  displayName:
    [record.first_name, record.last_name].filter(Boolean).join(' ') ||
    record.name ||
    record.email?.split('@')[0] ||
    'Membre',
  avatar: record.avatar ? pb.files.getURL(record, record.avatar, { thumb: '100x100' }) : undefined,
  isAdmin: record.role === 'admin',
  hiddenWidgets: Array.isArray(record.hidden_widgets) ? record.hidden_widgets : [],
})

const currentUser = () => (pb.authStore.isValid && pb.authStore.record ? formatUser(pb.authStore.record as UserRecord) : null)

export function useAuth() {
  const [user, setUser] = useState<AuthUser | null>(currentUser)
  const [loading, setLoading] = useState(pb.authStore.isValid)

  useEffect(() => {
    const unsubscribe = pb.authStore.onChange(() => setUser(currentUser()))

    // Refresh a stored session on load; drop it if the account no longer exists.
    if (pb.authStore.isValid) {
      pb.collection('users').authRefresh()
        .catch(() => pb.authStore.clear())
        .finally(() => setLoading(false))
    }

    return unsubscribe
  }, [])

  const login = async (email: string, password: string) => {
    await pb.collection('users').authWithPassword(email, password)
  }

  const register = async (email: string, password: string, firstName: string, lastName?: string) => {
    await pb.collection('users').create({
      email,
      password,
      passwordConfirm: password,
      first_name: firstName,
      last_name: lastName ?? '',
      name: [firstName, lastName].filter(Boolean).join(' '),
    })
    // No email confirmation on a local install: sign the new member in directly.
    await pb.collection('users').authWithPassword(email, password)
  }

  // Updating the signed-in record also updates the auth store, so `user` follows on its own.
  const update = async (data: Record<string, unknown>) => {
    if (!pb.authStore.record) return
    await pb.collection('users').update(pb.authStore.record.id, data)
  }

  const setHiddenWidgets = (hidden: string[]) => update({ hidden_widgets: hidden })

  /** `avatar`: a new photo, null to remove it, undefined to keep it. */
  const updateProfile = (profile: { firstName: string; lastName: string; avatar?: File | null }) =>
    update({
      first_name: profile.firstName,
      last_name: profile.lastName,
      name: [profile.firstName, profile.lastName].filter(Boolean).join(' '),
      ...(profile.avatar !== undefined ? { avatar: profile.avatar } : {}),
    })

  const changePassword = async (oldPassword: string, password: string) => {
    const email = pb.authStore.record?.email
    await update({ oldPassword, password, passwordConfirm: password })
    // A new password invalidates the session token: sign in again with it.
    if (email) await pb.collection('users').authWithPassword(email, password)
  }

  /** Confirmed by the current password (pb_hooks/account.pb.js), then signed in again with the new address. */
  const changeEmail = async (email: string, password: string) => {
    const r = await pb.send<{ email: string }>('/api/aboard/me/email', { method: 'POST', body: { email, password } })
    await pb.collection('users').authWithPassword(r.email, password)
  }

  const logout = async () => {
    pb.authStore.clear()
  }

  return { user, loading, login, register, logout, setHiddenWidgets, updateProfile, changePassword, changeEmail, isAuthenticated: !!user }
}
