import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Plus } from 'lucide-react'
import { Section } from '@/components/editorial'
import { CardDialog } from '@/components/card-dialog'
import { BandInput } from '@/components/band-input'
import { PasswordField } from '@/components/password-field'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { pbErrorMessage } from '@/lib/pocketbase'
import { isPasswordValid } from '@/lib/password'
import { useAccounts, type Account } from '@/hooks/useAccounts'
import type { AuthUser } from '@/hooks/useAuth'

/**
 * The accounts that sign in to aBoard, usually the bureau, and their role: admins switch tools,
 * rename the association and manage accounts. Distinct from the association's members (the
 * register, on the Members page), most of whom never sign in.
 */
export function Accounts({ user }: { user: AuthUser }) {
  const { accounts, error, setRole, addAccount } = useAccounts()

  useEffect(() => {
    if (error) toast.error(error)
  }, [error])

  const toggleAdmin = async (account: Account) => {
    const admin = account.role !== 'admin'
    try {
      await setRole(account.id, admin ? 'admin' : 'member')
      toast.success(admin ? `${account.name} est maintenant admin` : `${account.name} n’est plus admin`)
    } catch (err) {
      toast.error(pbErrorMessage(err, 'Impossible de changer le rôle'))
    }
  }

  const count = accounts?.length ?? 0

  return (
    <Section title={accounts === null ? 'Comptes' : `Comptes - ${count}`} aside="Les personnes qui se connectent à aBoard">
      {accounts === null ? (
        <p className="text-sm text-muted-foreground">Chargement des comptes…</p>
      ) : (
        <ul className="space-y-2">
          {accounts.map((a) => (
            <li key={a.id} className="flex items-center justify-between gap-6 bg-panel px-5 py-4">
              <span className="flex min-w-0 flex-col gap-0.5">
                <span className="truncate text-base">
                  {a.name}
                  {a.id === user.id && <span className="text-muted-foreground"> (vous)</span>}
                </span>
                {a.email && <span className="truncate text-sm text-muted-foreground">{a.email}</span>}
              </span>
              <span className="flex shrink-0 items-center gap-4">
                <span className="text-sm text-muted-foreground">{a.role === 'admin' ? 'Admin' : 'Membre'}</span>
                {user.isAdmin && (
                  <Button variant="outline" onClick={() => toggleAdmin(a)} className="h-9 px-4 font-normal">
                    {a.role === 'admin' ? 'Retirer admin' : 'Nommer admin'}
                  </Button>
                )}
              </span>
            </li>
          ))}
        </ul>
      )}
      {user.isAdmin && <AddAccount onAdd={addAccount} />}
    </Section>
  )
}

/**
 * Admins create an account: name, email and a password they hand over themselves (a local install
 * has no mail server to send an invitation), in a window. Once created, the window closes and the sign-in
 * details stay shown to be copied, until hidden.
 */
function AddAccount({ onAdd }: {
  onAdd: (account: { firstName: string; lastName: string; email: string; password: string }) => Promise<Account>
}) {
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [adding, setAdding] = useState(false)
  const [open, setOpen] = useState(false)
  const [created, setCreated] = useState<{ name: string; email: string; password: string } | null>(null)

  const close = () => {
    setOpen(false)
    setFirstName('')
    setLastName('')
    setEmail('')
    setPassword('')
  }

  const add = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!isPasswordValid(password)) {
      toast.error('Le mot de passe ne respecte pas tous les critères de sécurité.')
      return
    }
    setAdding(true)
    try {
      const account = await onAdd({ firstName: firstName.trim(), lastName: lastName.trim(), email: email.trim(), password })
      setCreated({ name: account.name, email: account.email ?? email.trim(), password })
      toast.success(`Compte créé pour ${account.name}`)
      close()
    } catch (err) {
      toast.error(pbErrorMessage(err, 'Impossible de créer ce compte'))
    } finally {
      setAdding(false)
    }
  }

  const copy = async () => {
    if (!created) return
    try {
      await navigator.clipboard.writeText(`Adresse : ${created.email}\nMot de passe : ${created.password}`)
      toast.success('Identifiants copiés')
    } catch {
      toast.error('Impossible de copier les identifiants')
    }
  }

  return (
    <div className="mt-6">
      <div className="flex justify-end">
        <Button variant="outline" onClick={() => setOpen(true)} className="h-11 gap-2 px-5 font-normal">
          <Plus aria-hidden="true" className="h-4 w-4" />
          Ajouter un compte
        </Button>
      </div>

      <CardDialog open={open} onClose={close} title="Nouveau compte">
        <form onSubmit={add} className="space-y-5">
          <div className="grid gap-5 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="new-account-first">Prénom</Label>
              <BandInput id="new-account-first" autoComplete="off" autoFocus value={firstName} onChange={(e) => setFirstName(e.target.value)} required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="new-account-last">Nom</Label>
              <BandInput id="new-account-last" autoComplete="off" value={lastName} onChange={(e) => setLastName(e.target.value)} />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="new-account-email">E-mail</Label>
            <BandInput id="new-account-email" type="email" autoComplete="off" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </div>
          <PasswordField id="new-account-password" label="Mot de passe" value={password} onChange={setPassword} mode="create" />
          <div className="flex items-center gap-3 pt-2">
            <Button type="button" variant="outline" onClick={close} className="h-11 px-5 font-normal">Annuler</Button>
            <Button type="submit" disabled={adding || !firstName.trim() || !email.trim() || !password} className="ml-auto h-11 px-5 font-normal">
              {adding ? 'Création…' : 'Créer le compte'}
            </Button>
          </div>
        </form>
      </CardDialog>

      {created && (
        <div className="mt-8 max-w-xl space-y-3 bg-panel px-5 py-4">
          <p className="text-base">Identifiants de {created.name}, à lui transmettre :</p>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
            <dt className="text-muted-foreground">Adresse</dt>
            <dd className="truncate">{created.email}</dd>
            <dt className="text-muted-foreground">Mot de passe</dt>
            <dd className="truncate">{created.password}</dd>
          </dl>
          <div className="flex items-center gap-5 pt-1">
            <Button onClick={copy} className="h-11 px-5 font-normal">Copier les identifiants</Button>
            <Button variant="outline" onClick={() => setCreated(null)} className="h-11 px-5 font-normal">Masquer</Button>
          </div>
          <p className="text-sm text-muted-foreground">Il pourra changer son mot de passe depuis son profil.</p>
        </div>
      )}
    </div>
  )
}
