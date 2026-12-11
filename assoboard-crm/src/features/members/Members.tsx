import { useEffect } from 'react'
import { toast } from 'sonner'
import { PageHeader } from '@/components/editorial'
import { Switch } from '@/components/ui/switch'
import { pbErrorMessage } from '@/lib/pocketbase'
import { useMembers, type Member } from '@/hooks/useMembers'
import type { AuthUser } from '@/hooks/useAuth'

/**
 * The association's members and their role. Everyone sees who is admin; admins also see the
 * emails and name or remove other admins (the server keeps at least one).
 */
export default function Members({ user }: { user: AuthUser }) {
  const { members, error, setRole } = useMembers()

  useEffect(() => {
    if (error) toast.error(error)
  }, [error])

  const setAdmin = async (member: Member, admin: boolean) => {
    try {
      await setRole(member.id, admin ? 'admin' : 'member')
      toast.success(admin ? `${member.name} est maintenant admin` : `${member.name} n’est plus admin`)
    } catch (err) {
      toast.error(pbErrorMessage(err, 'Impossible de changer le rôle'))
    }
  }

  const count = members?.length ?? 0

  return (
    <div className="space-y-12">
      <PageHeader
        title="Membres"
        description={members === null
          ? undefined
          : `${count} membre${count > 1 ? 's' : ''}${user.isAdmin ? '' : ' · seuls les admins peuvent changer les rôles'}`}
      />

      {members === null ? (
        <p className="text-sm text-muted-foreground">Chargement des membres…</p>
      ) : (
        <ul className="space-y-2">
          {members.map((m) => (
            <li key={m.id} className="flex items-center justify-between gap-6 bg-panel px-5 py-4">
              <span className="flex min-w-0 flex-col gap-0.5">
                <span className="truncate text-base">
                  {m.name}
                  {m.id === user.id && <span className="text-muted-foreground"> (vous)</span>}
                </span>
                {m.email && <span className="truncate text-sm text-muted-foreground">{m.email}</span>}
              </span>
              {user.isAdmin ? (
                <label htmlFor={`admin-${m.id}`} className="flex shrink-0 cursor-pointer items-center gap-3 text-sm">
                  Admin
                  <Switch id={`admin-${m.id}`} checked={m.role === 'admin'} onCheckedChange={(on) => setAdmin(m, on)} />
                </label>
              ) : (
                <span className="shrink-0 text-sm text-muted-foreground">{m.role === 'admin' ? 'Admin' : 'Membre'}</span>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
