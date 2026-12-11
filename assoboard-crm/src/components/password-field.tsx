import { useState } from 'react'
import { Eye, EyeOff, Copy, Wand2 } from 'lucide-react'
import { toast } from 'sonner'
import { BandInput } from '@/components/band-input'
import { Label } from '@/components/ui/label'
import { Req } from '@/components/editorial'
import { cn } from '@/lib/utils'
import { PASSWORD_CRITERIA, PASSWORD_MIN_LENGTH, generatePassword } from '@/lib/password'

const iconBtn = 'p-1.5 text-muted-foreground hover:text-foreground focus-visible:outline focus-visible:outline-1 focus-visible:outline-foreground'

/**
 * Password input with show/hide. In `create` mode it adds copy + generate
 * and the live list of security criteria.
 */
export function PasswordField({ id = 'password', label = 'Mot de passe', value, onChange, mode, required = true, autoComplete, shape }: {
  id?: string
  label?: string
  value: string
  onChange: (value: string) => void
  mode: 'create' | 'login'
  required?: boolean
  autoComplete?: string
  /** A fixed band shape, from shapeFor(); drawn from the field's id otherwise. */
  shape?: React.CSSProperties
}) {
  const [visible, setVisible] = useState(false)
  const create = mode === 'create'

  const handleGenerate = () => {
    onChange(generatePassword())
    setVisible(true)
  }

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(value)
      toast.success('Mot de passe copié')
    } catch {
      toast.error('Impossible de copier le mot de passe')
    }
  }

  const iconCount = 1 + (create ? 1 : 0) + (create && value ? 1 : 0)
  const padding = ['', 'pr-10', 'pr-[4.5rem]', 'pr-[6.5rem]'][iconCount]

  return (
    <div className="space-y-2">
      <Label htmlFor={id}>
        {label}
        {create && required && <Req />}
      </Label>
      <BandInput
        shape={shape}
        id={id}
        type={visible ? 'text' : 'password'}
        autoComplete={autoComplete ?? (create ? 'new-password' : 'current-password')}
        className={padding}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        required={required}
        minLength={create ? PASSWORD_MIN_LENGTH : undefined}
      >
        <div className="absolute inset-y-0 right-2 flex items-center">
          {create && value && (
            <button type="button" onClick={handleCopy} className={iconBtn} aria-label="Copier le mot de passe" title="Copier">
              <Copy className="h-4 w-4" />
            </button>
          )}
          <button type="button" onClick={() => setVisible((v) => !v)} className={iconBtn} aria-label={visible ? 'Masquer le mot de passe' : 'Afficher le mot de passe'} title={visible ? 'Masquer' : 'Afficher'}>
            {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
          {create && (
            <button type="button" onClick={handleGenerate} className={iconBtn} aria-label="Générer un mot de passe sécurisé" title="Générer un mot de passe sécurisé">
              <Wand2 className="h-4 w-4" />
            </button>
          )}
        </div>
      </BandInput>
      {create && (
        <ul className="grid grid-cols-1 gap-x-4 gap-y-1 pt-1 text-xs sm:grid-cols-2">
          {PASSWORD_CRITERIA.map(({ label, test }) => {
            const ok = test(value)
            return (
              <li key={label} className={cn('flex items-center gap-2', ok ? 'text-foreground' : 'text-muted-foreground')}>
                <span aria-hidden="true" className={cn('h-2 w-2 shrink-0 rounded-full', ok ? 'bg-foreground' : 'bg-foreground/20')} />
                {label}
                <span className="sr-only">{ok ? ' : respecté' : ' : non respecté'}</span>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
