import { PageHeader, Section } from '@/components/editorial'
import { Switch } from '@/components/ui/switch'
import { TOOLS, WIDGETS, type ToolKey, type WidgetKey } from '@/lib/modules'

/** One switch on a flat band, the same row for tools and widgets. */
function SwitchRow({ id, label, hint, checked, disabled, onChange }: {
  id: string
  label: string
  hint: string
  checked: boolean
  disabled?: boolean
  onChange: (checked: boolean) => void
}) {
  return (
    <label htmlFor={id} className={`flex items-center justify-between gap-6 bg-panel px-5 py-4 ${disabled ? '' : 'cursor-pointer'}`}>
      <span className="flex flex-col gap-0.5">
        <span className="text-base">{label}</span>
        <span className="text-sm text-muted-foreground">{hint}</span>
      </span>
      <Switch id={id} checked={checked} disabled={disabled} onCheckedChange={onChange} />
    </label>
  )
}

/**
 * The association's tools, switched on or off for everyone by admins (their data is kept when a
 * tool is off), and the widgets each member shows on their own dashboard.
 */
export default function Modules({ isAdmin, toolsLoaded, isToolOn, onToggleTool, hiddenWidgets, onToggleWidget }: {
  isAdmin: boolean
  toolsLoaded: boolean
  isToolOn: (key: ToolKey) => boolean
  onToggleTool: (key: ToolKey, on: boolean) => void
  hiddenWidgets: string[]
  onToggleWidget: (key: WidgetKey, shown: boolean) => void
}) {
  return (
    <div className="space-y-12">
      <PageHeader title="Modules" description="Ajoutez les outils dont votre association a besoin, retirez ceux qui ne servent pas." />

      <Section
        title="Outils de l’association"
        aside={isAdmin ? 'Pour tous les membres' : 'Seuls les admins peuvent les changer'}
      >
        <div className="space-y-2">
          {TOOLS.map((t) => (
            <SwitchRow
              key={t.key}
              id={`tool-${t.key}`}
              label={t.label}
              hint={t.hint}
              checked={isToolOn(t.key)}
              disabled={!isAdmin || !toolsLoaded}
              onChange={(on) => onToggleTool(t.key, on)}
            />
          ))}
        </div>
        <p className="mt-3 text-sm text-muted-foreground">
          Un outil retiré disparaît du menu ; ses données sont conservées et reviennent si on le rajoute.
        </p>
      </Section>

      <Section title="Mon accueil" aside="Rien que pour vous">
        <div className="space-y-2">
          {WIDGETS.map((w) => (
            <SwitchRow
              key={w.key}
              id={`widget-${w.key}`}
              label={w.label}
              hint={w.hint}
              checked={!hiddenWidgets.includes(w.key)}
              onChange={(shown) => onToggleWidget(w.key, shown)}
            />
          ))}
        </div>
      </Section>
    </div>
  )
}
