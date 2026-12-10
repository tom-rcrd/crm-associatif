import { PageHeader, Section } from '@/components/editorial'
import { Switch } from '@/components/ui/switch'
import type { AuthUser } from '@/hooks/useAuth'

type Key = 'show_weather' | 'show_speed'

const WIDGETS: { key: Key; label: string; hint: string }[] = [
  { key: 'show_weather', label: 'Afficher la météo', hint: 'Données locales en temps réel' },
  { key: 'show_speed', label: 'Afficher la connexion internet', hint: 'État, débits et latence mesurés au local' },
]

/** Full page on the violet background; each setting is a flat band. */
export default function Settings({ user, settings, onToggle }: {
  user: AuthUser
  settings: Record<Key, boolean>
  onToggle: (key: Key) => void
}) {
  return (
    <div className="space-y-12">
      <PageHeader title="Paramètres" />

      <p className="max-w-4xl text-3xl font-medium leading-tight tracking-tight md:text-4xl">
        Choisissez ce qui s’affiche sur votre accueil. Vos choix vous suivent sur tous les appareils de l’association.
      </p>

      <Section title="Tableau de bord">
        <div className="space-y-2">
          {WIDGETS.map((w) => (
            <label key={w.key} htmlFor={w.key} className="flex cursor-pointer items-center justify-between gap-6 bg-panel px-5 py-4">
              <span className="flex flex-col gap-0.5">
                <span className="text-base">{w.label}</span>
                <span className="text-sm text-muted-foreground">{w.hint}</span>
              </span>
              <Switch id={w.key} checked={settings[w.key]} onCheckedChange={() => onToggle(w.key)} />
            </label>
          ))}
        </div>
      </Section>

      <Section title="Compte">
        <dl className="space-y-2">
          {[
            { label: 'Nom', value: user.displayName },
            { label: 'Email', value: user.email },
          ].map((row) => (
            <div key={row.label} className="flex items-baseline justify-between gap-6 bg-panel px-5 py-4">
              <dt className="text-sm text-muted-foreground">{row.label}</dt>
              <dd className="truncate text-base">{row.value}</dd>
            </div>
          ))}
        </dl>
      </Section>
    </div>
  )
}
