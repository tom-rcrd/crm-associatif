import { useState, useEffect } from 'react'
import { pb, type TreasuryRecord } from '@/lib/pocketbase'
import { PageHeader, Reveal, Section } from '@/components/editorial'
import ConnectionWidget from './ConnectionWidget'
import WeatherWidget from './WeatherWidget'
import { DashboardSearch } from './DashboardSearch'
import type { ToolKey } from '@/lib/modules'

/**
 * Home page. Each member chooses its widgets on the Modules page (`hidden` lists those they hide);
 * the treasury figure only shows while the association uses the Treasury tool.
 */
export default function Dashboard({ hidden, isToolOn, onOpenTool, name }: {
  hidden: string[]
  isToolOn: (key: ToolKey) => boolean
  onOpenTool: (key: ToolKey) => void
  name?: string
}) {
  const showTreasury = isToolOn('treasury')
  const [stats, setStats] = useState({ members: 0, balance: 0, events: 3 })
  const shown = (key: string) => !hidden.includes(key)
  const [query, setQuery] = useState('')
  const searching = query.trim() !== ''

  useEffect(() => {
    if (!showTreasury) return
    pb.collection('treasury')
      .getFullList<TreasuryRecord>({ fields: 'amount' })
      .then((rows) => setStats((prev) => ({ ...prev, balance: rows.reduce((acc, t) => acc + Number(t.amount), 0) })))
      .catch(() => null)
  }, [showTreasury])

  const widgets = ['weather', 'connection', 'activity'].filter(shown)

  return (
    <div className="space-y-12">
      <PageHeader title={name ? `Hello ${name},` : 'Hello,'} />

      <DashboardSearch query={query} onQueryChange={setQuery} isToolOn={isToolOn} onOpen={onOpenTool} />

      {/* While there is text in the search, the cards fold away to leave room for the results, and
          unfold again once the search is empty. */}
      <Reveal open={!searching} bleed>
        <div className="space-y-12">
          {shown('stats') && (
            <div className="grid gap-4 md:grid-cols-3">
              {showTreasury && (
                <div className="-rotate-[0.6deg] bg-panel p-5">
                  <p className="text-sm text-muted-foreground">Trésorerie actuelle</p>
                  <p className="mt-2 text-5xl font-medium tracking-tight">
                    {stats.balance.toLocaleString('fr-FR')} €
                  </p>
                  <p className="mt-2 text-sm text-muted-foreground">+12 % par rapport au mois dernier</p>
                </div>
              )}
              <div className="rotate-[0.5deg] bg-panel p-5">
                <p className="text-sm text-muted-foreground">Membres actifs</p>
                <p className="mt-2 text-5xl font-medium tracking-tight">{stats.members || 42}</p>
                <p className="mt-2 text-sm text-muted-foreground">3 nouveaux cette semaine</p>
              </div>
              <div className="-rotate-[0.3deg] bg-panel p-5">
                <p className="text-sm text-muted-foreground">Événements à venir</p>
                <p className="mt-2 text-5xl font-medium tracking-tight">{stats.events}</p>
                <p className="mt-2 text-sm text-muted-foreground">Prochain : assemblée générale (J-5)</p>
              </div>
            </div>
          )}

          {/* The same grid as the stat cards, whatever widgets are hidden, so every box has the same width.
              items-start: each box keeps its own height, so opening details in one does not stretch the others. */}
          {widgets.length > 0 && (
            <div className="grid items-start gap-4 md:grid-cols-3">
              {/* White, slightly tilted boxes like the stat cards above (other angles, so the rows do not
                  repeat); what sits inside them is grey to stand out. */}
              {shown('weather') && <div className="rotate-[0.4deg] bg-panel p-5"><WeatherWidget /></div>}

              {shown('connection') && <div className="-rotate-[0.5deg] bg-panel p-5"><ConnectionWidget /></div>}

              {shown('activity') && (
                <Section title="Activité récente" className="rotate-[0.3deg] bg-panel p-5">
                  <ul>
                    {[
                      { label: 'Document partagé ajouté', time: 'Il y a 2 h' },
                      { label: 'Cotisation reçue (M. Martin)', time: 'Il y a 5 h' },
                      { label: 'Nouveau membre inscrit', time: 'Hier' },
                    ].map((item) => (
                      <li key={item.label} className="flex items-baseline justify-between gap-4 py-1.5 text-sm">
                        <span>{item.label}</span>
                        <span className="shrink-0 text-muted-foreground">{item.time}</span>
                      </li>
                    ))}
                  </ul>
                </Section>
              )}
            </div>
          )}

          {hidden.length === 4 && (
            <p className="text-sm text-muted-foreground">Votre accueil est vide : choisissez ce qui s’y affiche depuis la page Modules.</p>
          )}
        </div>
      </Reveal>
    </div>
  )
}
