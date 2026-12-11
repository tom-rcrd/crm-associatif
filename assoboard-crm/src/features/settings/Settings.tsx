import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { PageHeader, Section } from '@/components/editorial'
import { Switch } from '@/components/ui/switch'
import { Button } from '@/components/ui/button'
import { BandInput } from '@/components/band-input'
import { pb, pbErrorMessage } from '@/lib/pocketbase'
import type { AuthUser } from '@/hooks/useAuth'

interface Member {
  id: string
  name: string
  role: 'admin' | 'member'
  /** Sent to admins only. */
  email?: string
}

/**
 * The association's members and their role. Everyone sees who is admin; admins also see the
 * emails and name or remove other admins (the server keeps at least one).
 */
export default function Settings({ user, associationName, onRenameAssociation }: {
  user: AuthUser
  associationName: string
  onRenameAssociation: (name: string) => Promise<void>
}) {
  const [members, setMembers] = useState<Member[] | null>(null)
  const [name, setName] = useState(associationName)
  const [saving, setSaving] = useState(false)

  const rename = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    try {
      await onRenameAssociation(name)
      toast.success(name.trim() ? `Le site s’appelle maintenant « aBoard pour ${name.trim()} »` : 'Nom de l’association retiré')
    } catch (err) {
      toast.error(pbErrorMessage(err, 'Impossible d’enregistrer le nom'))
    } finally {
      setSaving(false)
    }
  }

  useEffect(() => {
    pb.send<Member[]>('/api/aboard/members', {})
      .then(setMembers)
      .catch((err) => {
        setMembers([])
        toast.error(pbErrorMessage(err, 'Impossible de charger les membres'))
      })
  }, [])

  const setAdmin = async (member: Member, admin: boolean) => {
    const role = admin ? 'admin' : 'member'
    try {
      await pb.send(`/api/aboard/members/${member.id}/role`, { method: 'POST', body: { role } })
      setMembers((list) => list?.map((m) => (m.id === member.id ? { ...m, role } : m)) ?? null)
      toast.success(admin ? `${member.name} est maintenant admin` : `${member.name} n’est plus admin`)
    } catch (err) {
      toast.error(pbErrorMessage(err, 'Impossible de changer le rôle'))
    }
  }

  return (
    <div className="space-y-12">
      <PageHeader title="Paramètres" />

      <Section title="Association">
        {user.isAdmin ? (
          <form onSubmit={rename} className="flex max-w-xl flex-col gap-2 sm:flex-row">
            <BandInput
              aria-label="Nom de l’association"
              placeholder="Nom de l’association"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={100}
              wrapperClassName="flex-1"
            />
            <Button type="submit" disabled={saving || name.trim() === associationName} className="h-11 px-5 font-normal">
              {saving ? 'Enregistrement…' : 'Enregistrer'}
            </Button>
          </form>
        ) : (
          <p className="bg-panel px-5 py-4 text-base">{associationName || <span className="text-muted-foreground">Pas encore de nom</span>}</p>
        )}
      </Section>

      <Section
        title="Membres"
        aside={user.isAdmin ? undefined : 'Seuls les admins peuvent changer les rôles'}
      >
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
      </Section>
    </div>
  )
}
