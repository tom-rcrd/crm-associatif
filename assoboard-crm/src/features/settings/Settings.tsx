import { useState } from 'react'
import { toast } from 'sonner'
import { PageHeader, Section } from '@/components/editorial'
import { Button } from '@/components/ui/button'
import { BandInput } from '@/components/band-input'
import { pbErrorMessage } from '@/lib/pocketbase'
import type { AuthUser } from '@/hooks/useAuth'
import { Accounts } from './Accounts'


/** The association's settings: its name, which admins can change, and the accounts that sign in. */
export default function Settings({ user, associationName, onRenameAssociation }: {
  user: AuthUser
  associationName: string
  onRenameAssociation: (name: string) => Promise<void>
}) {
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

      <Accounts user={user} />
    </div>
  )
}
