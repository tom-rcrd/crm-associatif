import { useState, useEffect } from 'react'
import { pb, type UserRecord } from '../lib/pocketbase'

export interface AuthUser {
  id: string
  email?: string
  displayName: string
  avatar?: string
  hideWeather: boolean
  hideSpeed: boolean
}

const formatUser = (record: UserRecord): AuthUser => ({
  id: record.id,
  email: record.email,
  displayName:
    [record.first_name, record.last_name].filter(Boolean).join(' ') ||
    record.name ||
    record.email?.split('@')[0] ||
    'Membre',
  avatar: record.avatar ? pb.files.getURL(record, record.avatar, { thumb: '100x100' }) : undefined,
  hideWeather: !!record.hide_weather,
  hideSpeed: !!record.hide_speed,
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

  const updatePrefs = async (prefs: { hide_weather?: boolean; hide_speed?: boolean }) => {
    if (!pb.authStore.record) return
    await pb.collection('users').update(pb.authStore.record.id, prefs)
  }

  const logout = async () => {
    pb.authStore.clear()
  }

  return { user, loading, login, register, logout, updatePrefs, isAuthenticated: !!user }
}
