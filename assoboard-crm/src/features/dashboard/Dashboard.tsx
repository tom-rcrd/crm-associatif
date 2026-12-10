import { useState, useEffect } from 'react'
import { supabase } from '@/lib/supabase'
import { PageHeader, Section } from '@/components/editorial'
import { cn } from '@/lib/utils'

function Meter({ label, value, unit, percent }: { label: string; value: number; unit: string; percent: number }) {
  return (
    <div className="space-y-2 py-3">
      <div className="flex items-baseline justify-between text-sm">
        <span className="text-muted-foreground">{label}</span>
        <span className="font-medium tabular-nums">{value} {unit}</span>
      </div>
      <div className="h-1.5 w-full bg-foreground/15" role="meter" aria-label={label} aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}>
        <div className="h-full bg-foreground" style={{ width: `${percent}%` }} />
      </div>
    </div>
  )
}

function Row({ label, value, className }: { label: string; value: React.ReactNode; className?: string }) {
  return (
    <div className={cn('flex items-baseline justify-between gap-4 py-2.5 text-sm', className)}>
      <span className="text-muted-foreground">{label}</span>
      <span className="text-right tabular-nums">{value}</span>
    </div>
  )
}

export default function Dashboard({ settings = { show_weather: true, show_speed: true } }: { settings?: { show_weather: boolean, show_speed: boolean } }) {
  const [weather, setWeather] = useState({ temp: 22, condition: 'Ensoleillé', city: 'Paris' })
  const [speed] = useState({ download: 450, upload: 120, latency: 12 })
  const [stats, setStats] = useState({ members: 0, balance: 0, events: 3 })

  useEffect(() => {
    // Charger les stats depuis Supabase
    const loadStats = async () => {
      // Récupérer le solde de la trésorerie
      const { data: treasuryData } = await supabase
        .from('treasury')
        .select('amount')

      if (treasuryData) {
        const balance = treasuryData.reduce((acc, t) => acc + Number(t.amount), 0)
        setStats(prev => ({ ...prev, balance }))
      }
    }

    loadStats()
  }, [])

  // Mock weather update
  useEffect(() => {
    const timer = setInterval(() => {
      setWeather(prev => ({ ...prev, temp: prev.temp + (Math.random() > 0.5 ? 1 : -1) }))
    }, 10000)
    return () => clearInterval(timer)
  }, [])

  const widgets = [settings.show_weather, settings.show_speed].filter(Boolean).length

  return (
    <div className="space-y-12">
      <PageHeader
        title="Tableau de bord"
        description="Bienvenue sur aBoard. Voici les dernières nouvelles de l'association."
      />

      <div className="grid gap-4 md:grid-cols-3">
        <div className="rounded-xl bg-azure p-5">
          <p className="text-sm">Trésorerie actuelle</p>
          <p className="mt-6 text-5xl font-medium tracking-tight tabular-nums">
            {stats.balance.toLocaleString('fr-FR')} €
          </p>
          <p className="mt-2 text-sm">+12 % par rapport au mois dernier</p>
        </div>
        <div className="rounded-xl bg-surface p-5">
          <p className="text-sm text-muted-foreground">Membres actifs</p>
          <p className="mt-6 text-5xl font-medium tracking-tight tabular-nums">{stats.members || 42}</p>
          <p className="mt-2 text-sm text-muted-foreground">3 nouveaux cette semaine</p>
        </div>
        <div className="rounded-xl bg-surface p-5">
          <p className="text-sm text-muted-foreground">Événements à venir</p>
          <p className="mt-6 text-5xl font-medium tracking-tight tabular-nums">{stats.events}</p>
          <p className="mt-2 text-sm text-muted-foreground">Prochain : assemblée générale (J-5)</p>
        </div>
      </div>

      <div className={cn('grid gap-10', widgets === 2 && 'lg:grid-cols-3', widgets === 1 && 'lg:grid-cols-2')}>
        {settings.show_weather && (
          <Section title="Météo locale" aside={weather.city}>
            <div className="flex items-baseline gap-4 pb-4">
              <span className="text-6xl font-medium tracking-tight tabular-nums">{weather.temp}°</span>
              <span className="text-muted-foreground">{weather.condition}</span>
            </div>
            <div >
              <Row label="Vent" value="12 km/h" />
              <Row label="Précipitations" value="5 %" />
            </div>
          </Section>
        )}

        {settings.show_speed && (
          <Section title="Box de l'association" aside="Temps réel">
            <div>
              <Meter label="Téléchargement" value={speed.download} unit="Mbps" percent={85} />
              <Meter label="Envoi" value={speed.upload} unit="Mbps" percent={45} />
              <Row label="Latence" value={`${speed.latency} ms`} className="py-3" />
            </div>
          </Section>
        )}

        <Section title="Activité récente" aside="Mises à jour du CRM">
          <ul>
            {[
              { label: 'Document partagé ajouté', time: 'Il y a 2 h' },
              { label: 'Cotisation reçue (M. Martin)', time: 'Il y a 5 h' },
              { label: 'Nouveau membre inscrit', time: 'Hier' },
            ].map((item) => (
              <li key={item.label} className="flex items-baseline justify-between gap-4 py-2.5 text-sm">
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
