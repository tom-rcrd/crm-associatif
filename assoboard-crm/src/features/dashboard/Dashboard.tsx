import { useState, useEffect } from 'react'
import { pb, type TreasuryRecord } from '@/lib/pocketbase'
import { PageHeader, Section } from '@/components/editorial'
import { cn } from '@/lib/utils'
import ConnectionWidget from './ConnectionWidget'
import WeatherWidget from './WeatherWidget'

export default function Dashboard({ settings = { show_weather: true, show_speed: true }, name }: { settings?: { show_weather: boolean, show_speed: boolean }, name?: string }) {
  const [stats, setStats] = useState({ members: 0, balance: 0, events: 3 })

  useEffect(() => {
    // Charger les stats depuis Supabase
    const loadStats = async () => {
      // Récupérer le solde de la trésorerie
      const treasuryData = await pb.collection('treasury')
        .getFullList<TreasuryRecord>({ fields: 'amount' })
        .catch(() => null)
      if (treasuryData) {
        const balance = treasuryData.reduce((acc, t) => acc + Number(t.amount), 0)
        setStats(prev => ({ ...prev, balance }))
      }
    }

    loadStats()
  }, [])

  const widgets = [settings.show_weather, settings.show_speed].filter(Boolean).length

  return (
    <div className="space-y-12">
      <PageHeader title={name ? `Hello ${name},` : 'Hello,'} />

      <div className="grid gap-4 md:grid-cols-3">
        <div className="-rotate-[0.6deg] bg-panel p-5">
          <p className="text-sm text-muted-foreground">Trésorerie actuelle</p>
          <p className="mt-2 text-5xl font-medium tracking-tight">
            {stats.balance.toLocaleString('fr-FR')} €
          </p>
          <p className="mt-2 text-sm text-muted-foreground">+12 % par rapport au mois dernier</p>
        </div>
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

      <div className={cn('grid gap-10', widgets === 2 && 'lg:grid-cols-3', widgets === 1 && 'lg:grid-cols-2')}>
        {settings.show_weather && <WeatherWidget />}

        {settings.show_speed && <ConnectionWidget />}

        <Section title="Activité récente">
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
      </div>
    </div>
  )
}
