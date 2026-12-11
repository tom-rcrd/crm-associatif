import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { pb, pbErrorMessage } from '@/lib/pocketbase'
import { Disclosure, Section, TextAction } from '@/components/editorial'
import { cn } from '@/lib/utils'
import {
  availability, computeStatus, fmt, formatDuration, isLiveFresh, liveStats, relative, timeline,
  type Level, type Quality, type LiveSample, type LiveState, type NetworkCheck,
} from './connection'

const LIVE_ID = 'networklive0001'
const DOT: Record<Level, string> = { ok: 'bg-status-ok', warn: 'bg-status-warn', down: 'bg-status-down' }
/** Colour of the overall grade, from green (very good) to red (cut). */
const QUALITY_DOT: Record<Quality, string> = {
  great: 'bg-status-ok',
  good: 'bg-status-good',
  fair: 'bg-status-fair',
  poor: 'bg-status-poor',
  down: 'bg-status-down',
  pending: 'bg-foreground/20',
}

function Row({ label, value, note }: { label: string; value: React.ReactNode; note?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-1.5 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <span className="text-right">
        {value}
        {note && <span className="ml-2 text-xs text-muted-foreground">{note}</span>}
      </span>
    </div>
  )
}

const ms = (v: number | null | undefined) => (v || v === 0 ? `${fmt(v)} ms` : '—')
const mbps = (v: number | null | undefined) => (v ? `${fmt(v, v < 10 ? 1 : 0)} Mbit/s` : '—')

/** Latency over the last 5 minutes; gaps where no reply, red marks when offline. */
function LatencyCurve({ samples }: { samples: LiveSample[] }) {
  const W = 300
  const H = 48
  const n = Math.max(samples.length, 2)
  const values = samples.map((s) => s.ms).filter((v): v is number => v !== null)
  const max = Math.max(20, ...values) * 1.15
  const x = (i: number) => (i / (n - 1)) * W
  const y = (v: number) => H - (v / max) * H

  // Split the line at missing samples.
  const segments: string[] = []
  let current = ''
  samples.forEach((s, i) => {
    if (s.ms === null) {
      if (current) segments.push(current)
      current = ''
    } else {
      current += `${current ? 'L' : 'M'}${x(i).toFixed(1)},${y(s.ms).toFixed(1)}`
    }
  })
  if (current) segments.push(current)

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-12 w-full overflow-visible" preserveAspectRatio="none" role="img"
      aria-label={`Latence des 5 dernières minutes, de ${fmt(Math.min(...values, 0))} à ${fmt(Math.max(...values, 0))} ms`}>
      {segments.map((d, i) => (
        <path key={i} d={d} fill="none" stroke="currentColor" strokeWidth="1.5" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
      ))}
      {samples.map((s, i) => !s.online && (
        <rect key={i} x={x(i) - 1.5} y={0} width={3} height={H} className="fill-status-down" />
      ))}
    </svg>
  )
}

export default function ConnectionWidget() {
  const [checks, setChecks] = useState<NetworkCheck[]>([])
  const [live, setLive] = useState<LiveState | null>(null)
  const [loading, setLoading] = useState(true)
  const [testing, setTesting] = useState(false)
  const [, setTick] = useState(0)

  useEffect(() => {
    const since = new Date(Date.now() - 24 * 3600000).toISOString().replace('T', ' ')
    Promise.all([
      pb.collection('network_checks')
        .getFullList<NetworkCheck>({ filter: pb.filter('created >= {:since}', { since }), sort: '-created' })
        .then(setChecks),
      pb.collection('network_live').getOne<LiveState>(LIVE_ID).then(setLive).catch(() => null), // none before the first sample
    ])
      .catch((err) => toast.error(pbErrorMessage(err, 'Impossible de charger les mesures')))
      .finally(() => setLoading(false))

    // Pushed by the server: the live state every second, the minute summaries for history.
    const subs = [
      pb.collection('network_live').subscribe<LiveState>('*', (e) => setLive(e.record)),
      pb.collection('network_checks').subscribe<NetworkCheck>('*', (e) => {
        if (e.action === 'create') setChecks((prev) => [e.record, ...prev])
      }),
    ]
    // Re-render so "il y a x min" and staleness stay current.
    const timer = setInterval(() => setTick((t) => t + 1), 10000)
    return () => {
      subs.forEach((s) => s.then((unsubscribe) => unsubscribe()).catch(() => {}))
      clearInterval(timer)
    }
  }, [])

  const runTest = async () => {
    setTesting(true)
    try {
      await pb.send('/api/aboard/network/speedtest', { method: 'POST' })
      toast.success('Test de débit terminé')
    } catch (err) {
      toast.error(pbErrorMessage(err, 'Le test de débit a échoué'))
    } finally {
      setTesting(false)
    }
  }

  const fresh = isLiveFresh(live)
  const speed = checks.find((c) => c.kind === 'speed')
  const status = computeStatus(checks, live)
  const stats = liveStats(fresh ? live : null)
  const box = fresh ? live!.box : null
  const avail = availability(checks)
  const slots = timeline(checks)

  return (
    <Section
      title="Connexion internet"
      aside={loading ? undefined : (
        <span className="flex items-center gap-2 text-base text-foreground" role="status">
          <span className={cn('h-3 w-3 shrink-0 rounded-full', QUALITY_DOT[status.quality], fresh && 'animate-pulse')} aria-hidden="true" />
          {status.label}
        </span>
      )}
    >
      {loading ? (
        <p className="text-sm text-muted-foreground">Chargement des mesures…</p>
      ) : (
        <div className="space-y-4">
          {/* Essentials, always visible */}
          {status.reasons.length > 0 && (
            <div className="-mt-2 space-y-0.5">
              {status.reasons.map((r) => (
                <p key={r} className="text-sm text-muted-foreground">{r}</p>
              ))}
            </div>
          )}

          <div className="grid grid-cols-3 gap-2">
            {[
              { label: 'Latence', value: fresh ? live!.latency_ms : checks[0]?.latency_ms, unit: 'ms' },
              { label: 'Téléchargement', value: speed?.download_mbps || null, unit: 'Mbit/s' },
              { label: 'Envoi', value: speed?.upload_mbps || null, unit: 'Mbit/s' },
            ].map((f) => (
              <div key={f.label} className="min-w-0 bg-background px-3 py-2.5">
                <p className="truncate text-xs text-muted-foreground">{f.label}</p>
                <p className="mt-1 whitespace-nowrap text-lg font-medium leading-tight tracking-tight">
                  {f.value || f.value === 0 ? fmt(f.value, f.value < 10 && f.unit !== 'ms' ? 1 : 0) : '—'}
                </p>
                <p className="text-xs text-muted-foreground">{f.unit}</p>
              </div>
            ))}
          </div>

          {/* Details, on demand */}
          <Disclosure storageKey="connection-details">
            <div className="space-y-5 pt-1">
              {fresh && live!.samples.length > 1 && (
                <div>
                  <LatencyCurve samples={live!.samples} />
                  <p className="mt-1 text-xs text-muted-foreground">Latence des 5 dernières minutes, mesurée chaque seconde</p>
                </div>
              )}

              <div>
                <Row label="Gigue" value={ms(fresh ? stats.jitterMs && Math.round(stats.jitterMs) : checks[0]?.jitter_ms)} />
                <Row label="Paquets perdus" value={fresh && stats.lossPct !== null ? `${fmt(stats.lossPct)} %` : checks[0] ? `${fmt(checks[0].loss_pct ?? 0)} %` : '—'} />
                {box?.traffic_supported && (
                  <Row label="Trafic en cours" value={`↓ ${box.rx_mbps ? mbps(box.rx_mbps) : '0'} · ↑ ${box.tx_mbps ? mbps(box.tx_mbps) : '0'}`} />
                )}
                <Row label="Dernier test de débit" value={speed ? relative(speed.created) : '—'} />
                <Row label="Disponibilité 24 h" value={avail === null ? '—' : `${fmt(avail, 1)} %`} />
                {box && <Row label="Box" value={box.model || 'Détectée'} />}
                {box && (
                  <Row
                    label="État de la box"
                    value={box.connection === 'Connected' ? 'Connectée' : box.connection || '—'}
                    note={box.connection === 'Connected' && box.uptime_s ? `depuis ${formatDuration(box.uptime_s)}` : undefined}
                  />
                )}
              </div>

              <div>
                <div className="flex h-6 items-end gap-[2px]" aria-label="Historique des dernières 24 heures">
                  {slots.map((lvl, i) => (
                    <span key={i} className={cn('flex-1 rounded-full', lvl ? cn(DOT[lvl], 'h-full') : 'h-1.5 bg-foreground/10')} />
                  ))}
                </div>
                <div className="mt-1 flex justify-between text-xs text-muted-foreground">
                  <span>il y a 24 h</span>
                  <span>maintenant</span>
                </div>
              </div>

              <div className="flex items-baseline justify-between gap-4 text-sm">
                <span className="text-muted-foreground">Débit mesuré toutes les 30 min</span>
                <TextAction onClick={runTest} disabled={testing}>
                  {testing ? 'Test en cours…' : 'Tester le débit'}
                </TextAction>
              </div>
            </div>
          </Disclosure>
        </div>
      )}
    </Section>
  )
}
