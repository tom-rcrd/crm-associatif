import { useRef, useState } from 'react'
import { toast } from 'sonner'
import { PageHeader, Section, TextAction } from '@/components/editorial'
import { BandInput } from '@/components/band-input'
import { PasswordField } from '@/components/password-field'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { pbErrorMessage } from '@/lib/pocketbase'
import { isPasswordValid } from '@/lib/password'
import { shapeFor } from '@/lib/random-shape'
import type { AuthUser } from '@/hooks/useAuth'

// A gentle, balanced shape picked for this field among a few drawn ones.
const CURRENT_PASSWORD_SHAPE = shapeFor('current-password', 0.25)

const initials = (name: string) => name.trim().split(/\s+/).slice(0, 2).map((w) => w.charAt(0).toUpperCase()).join('')

/** The signed-in member's own page: photo, name, email and password. */
export default function Profile({ user, onSave, onChangePassword, onChangeEmail }: {
  user: AuthUser
  onSave: (profile: { firstName: string; lastName: string; avatar?: File | null }) => Promise<void>
  onChangePassword: (oldPassword: string, password: string) => Promise<void>
  onChangeEmail: (email: string, password: string) => Promise<void>
}) {
  const fileRef = useRef<HTMLInputElement>(null)
  const [firstName, setFirstName] = useState(user.firstName)
  const [lastName, setLastName] = useState(user.lastName)
  const [saving, setSaving] = useState(false)
  const [oldPassword, setOldPassword] = useState('')
  const [password, setPassword] = useState('')
  const [changing, setChanging] = useState(false)
  const [email, setEmail] = useState(user.email ?? '')
  const [emailPassword, setEmailPassword] = useState('')
  const [changingEmail, setChangingEmail] = useState(false)

  const changeEmail = async (e: React.FormEvent) => {
    e.preventDefault()
    setChangingEmail(true)
    try {
      await onChangeEmail(email.trim(), emailPassword)
      setEmailPassword('')
      toast.success('Adresse e-mail changée')
    } catch (err) {
      toast.error(pbErrorMessage(err, 'Impossible de changer l’adresse'))
    } finally {
      setChangingEmail(false)
    }
  }

  const save = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    try {
      await onSave({ firstName: firstName.trim(), lastName: lastName.trim() })
      toast.success('Profil enregistré')
    } catch (err) {
      toast.error(pbErrorMessage(err, 'Impossible d’enregistrer le profil'))
    } finally {
      setSaving(false)
    }
  }

  const setPhoto = async (avatar: File | null) => {
    try {
      await onSave({ firstName: user.firstName, lastName: user.lastName, avatar })
      toast.success(avatar ? 'Photo mise à jour' : 'Photo retirée')
    } catch (err) {
      toast.error(pbErrorMessage(err, 'Impossible de changer la photo'))
    }
  }

  const changePassword = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!isPasswordValid(password)) {
      toast.error('Le nouveau mot de passe ne respecte pas tous les critères de sécurité.')
      return
    }
    setChanging(true)
    try {
      await onChangePassword(oldPassword, password)
      setOldPassword('')
      setPassword('')
      toast.success('Mot de passe changé')
    } catch (err) {
      const status = (err as { status?: number })?.status
      toast.error(status === 400 ? 'Mot de passe actuel incorrect.' : pbErrorMessage(err, 'Impossible de changer le mot de passe'))
    } finally {
      setChanging(false)
    }
  }

  return (
    <div className="space-y-12">
      <PageHeader title="Profil" />

      <Section title="Photo">
        <div className="flex items-center gap-6">
          {/* The photo itself opens the file picker too; it tips slightly on hover, like the bands. */}
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            aria-label={user.avatar ? 'Changer la photo' : 'Ajouter une photo'}
            className="shrink-0 rounded-full transition-transform duration-200 hover:-rotate-6 focus-visible:-rotate-6 focus-visible:outline-none"
          >
            <Avatar className="h-20 w-20">
              {user.avatar && <AvatarImage src={user.avatar} alt="" />}
              <AvatarFallback className="bg-violet text-xl font-medium text-foreground">{initials(user.displayName)}</AvatarFallback>
            </Avatar>
          </button>
          <div className="flex items-center gap-5">
            {/* A band with a "+", like "Ajouter un document". */}
            <Button variant="outline" onClick={() => fileRef.current?.click()} className="h-10 justify-between gap-8 px-4 font-normal">
              {user.avatar ? 'Changer la photo' : 'Ajouter une photo'}
              <span aria-hidden="true" className="text-lg leading-none">+</span>
            </Button>
            {user.avatar && <TextAction tone="danger" onClick={() => setPhoto(null)}>Retirer</TextAction>}
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0]
              e.target.value = ''
              if (file) setPhoto(file)
            }}
          />
        </div>
      </Section>

      <Section title="Identité">
        <form onSubmit={save} className="max-w-xl space-y-5">
          <div className="grid gap-5 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="profile-first">Prénom</Label>
              <BandInput id="profile-first" autoComplete="given-name" value={firstName} onChange={(e) => setFirstName(e.target.value)} required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="profile-last">Nom</Label>
              <BandInput id="profile-last" autoComplete="family-name" value={lastName} onChange={(e) => setLastName(e.target.value)} />
            </div>
          </div>
          <Button type="submit" disabled={saving || !firstName.trim()} className="h-11 px-5 font-normal">
            {saving ? 'Enregistrement…' : 'Enregistrer'}
          </Button>
        </form>
      </Section>

      <Section title="Adresse e-mail">
        <form onSubmit={changeEmail} className="max-w-xl space-y-5">
          <div className="space-y-2">
            <Label htmlFor="profile-email">Adresse e-mail</Label>
            <BandInput id="profile-email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </div>
          {/* Asked only once the address is edited: changing it is confirmed by the current password. */}
          {email.trim().toLowerCase() !== (user.email ?? '').toLowerCase() && (
            <PasswordField id="email-password" label="Mot de passe actuel, pour confirmer" value={emailPassword} onChange={setEmailPassword} mode="login" />
          )}
          <Button type="submit" disabled={changingEmail || !emailPassword || email.trim().toLowerCase() === (user.email ?? '').toLowerCase()} className="h-11 px-5 font-normal">
            {changingEmail ? 'Changement…' : 'Changer l’adresse'}
          </Button>
        </form>
      </Section>

      <Section title="Mot de passe">
        <form onSubmit={changePassword} className="max-w-xl space-y-5">
          {/* For the browser's password manager: without a username next to the password fields, it
              pastes the saved email into the nearest text box (first or last name). Invisible, read-only. */}
          <input type="email" name="username" autoComplete="username" value={user.email} readOnly tabIndex={-1} aria-hidden="true" className="sr-only" />
          <PasswordField id="old-password" label="Mot de passe actuel" value={oldPassword} onChange={setOldPassword} mode="login" shape={CURRENT_PASSWORD_SHAPE} />
          <PasswordField id="new-password" label="Nouveau mot de passe" value={password} onChange={setPassword} mode="create" />
          <Button type="submit" disabled={changing || !oldPassword || !password} className="h-11 px-5 font-normal">
            {changing ? 'Changement…' : 'Changer le mot de passe'}
          </Button>
        </form>
      </Section>
    </div>
  )
}
