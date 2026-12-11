import type { RecordModel } from 'pocketbase'

export interface NetworkCheck extends RecordModel {
  kind: 'ping' | 'speed'
  online: boolean
  latency_ms: number
  jitter_ms: number
  loss_pct: number
  download_mbps: number
  upload_mbps: number
  error: string
  created: string
}

export interface LiveSample { t: string; ms: number | null; online: boolean }

export interface BoxState {
  model: string
  connection: string        // UPnP: "Connected", "Disconnected", …
  link: string              // UPnP: "Up", "Down", …
  uptime_s: number | null   // since the box's last internet reconnection
  traffic_supported: boolean
  rx_mbps: number | null    // current traffic through the box
  tx_mbps: number | null
}

export interface LiveState extends RecordModel {
  online: boolean
  latency_ms: number | null
  samples: LiveSample[]
  box: BoxState | null
  updated: string
}

export type Level = 'ok' | 'warn' | 'down'

/** Thresholds for the status light. Tune here. */
export const THRESHOLDS = {
  latencyMs: 100,        // above: orange
  jitterMs: 30,          // above: orange
  lossPct: 5,            // at or above: orange
  downloadMbps: 10,      // below (recent test): orange
  staleMinutes: 3,       // no minute summary for longer: orange
  liveStaleSeconds: 10,  // no live sample for longer: orange
  recoveredMinutes: 15,  // outage that ended less than this ago: orange
}

export const parseDate = (s: string) => new Date(s.includes('T') ? s : s.replace(' ', 'T'))

const minutesAgo = (s: string) => (Date.now() - parseDate(s).getTime()) / 60000

/** Level of a single measurement, ignoring context. */
export function checkLevel(c: NetworkCheck): Level {
  if (!c.online) return 'down'
  if (c.latency_ms > THRESHOLDS.latencyMs || c.jitter_ms > THRESHOLDS.jitterMs || c.loss_pct >= THRESHOLDS.lossPct) return 'warn'
  return 'ok'
}

/** Overall grade of the connection, from best to worst; "pending" until the first measurement. */
export type Quality = 'great' | 'good' | 'fair' | 'poor' | 'down' | 'pending'

export const QUALITY_LABEL: Record<Quality, string> = {
  great: 'Très bonne',
  good: 'Bonne',
  fair: 'Moyenne',
  poor: 'Mauvaise',
  down: 'Coupée',
  pending: 'En attente',
}

/**
 * Grade limits per measure: [very good, good, fair]; beyond the last one it is poor. Each measure
 * is graded on its own and the connection takes the worst grade. Tune here.
 */
export const GRADES = {
  latencyMs: [30, 60, 100],      // at or below
  jitterMs: [5, 15, 30],         // at or below
  lossPct: [0.5, 2, 5],          // below
  downloadMbps: [100, 30, 10],   // at or above (recent speed test only)
}

const RANK: Quality[] = ['great', 'good', 'fair', 'poor']
const worse = (a: Quality, b: Quality) => (RANK.indexOf(a) >= RANK.indexOf(b) ? a : b)
const gradeUp = (v: number, [a, b, c]: number[]): Quality => (v <= a ? 'great' : v <= b ? 'good' : v <= c ? 'fair' : 'poor')
const gradeLoss = (v: number, [a, b, c]: number[]): Quality => (v < a ? 'great' : v < b ? 'good' : v < c ? 'fair' : 'poor')
const gradeDown = (v: number, [a, b, c]: number[]): Quality => (v >= a ? 'great' : v >= b ? 'good' : v >= c ? 'fair' : 'poor')

/** Grade from the figures at hand (null = not measured); reasons name what pulls it to fair or poor. */
function grade(m: { latencyMs: number | null; jitterMs: number | null; lossPct: number | null; downloadMbps: number | null }): { quality: Quality; reasons: string[] } {
  let quality: Quality = 'great'
  const reasons: string[] = []
  const take = (q: Quality, reason: string) => {
    quality = worse(q, quality)
    if (q === 'fair' || q === 'poor') reasons.push(reason)
  }
  if (m.latencyMs !== null) take(gradeUp(m.latencyMs, GRADES.latencyMs), `Latence élevée (${fmt(m.latencyMs)} ms).`)
  if (m.jitterMs !== null) take(gradeUp(m.jitterMs, GRADES.jitterMs), `Latence instable (gigue ${fmt(m.jitterMs)} ms).`)
  if (m.lossPct !== null) take(gradeLoss(m.lossPct, GRADES.lossPct), `Paquets perdus (${fmt(m.lossPct)} %).`)
  if (m.downloadMbps !== null) take(gradeDown(m.downloadMbps, GRADES.downloadMbps), `Débit faible (${fmt(m.downloadMbps)} Mbit/s).`)
  return { quality, reasons }
}

/** Level of a grade, for the 24-hour strip and anything that only needs three states. */
const LEVEL: Record<Quality, Level> = { great: 'ok', good: 'ok', fair: 'warn', poor: 'warn', down: 'down', pending: 'warn' }

export interface Status {
  quality: Quality
  level: Level
  label: string
  reasons: string[]
}

const status = (quality: Quality, reasons: string[] = []): Status =>
  ({ quality, level: LEVEL[quality], label: QUALITY_LABEL[quality], reasons })

/** Download speed of a speed test from the last two hours, or null. */
const recentDownload = (checks: NetworkCheck[]) => {
  const speed = checks.find((c) => c.kind === 'speed' && c.download_mbps > 0)
  return speed && minutesAgo(speed.created) < 120 ? speed.download_mbps : null
}

/** Live figures over the samples of the last 5 minutes. */
export function liveStats(live: LiveState | null) {
  const samples = live?.samples ?? []
  const times = samples.filter((s) => s.ms !== null).map((s) => s.ms as number)
  let jitterMs: number | null = null
  if (times.length >= 2) {
    let sum = 0
    for (let i = 1; i < times.length; i++) sum += Math.abs(times[i] - times[i - 1])
    jitterMs = sum / (times.length - 1)
  }
  return {
    jitterMs,
    lossPct: samples.length ? ((samples.length - times.length) / samples.length) * 100 : null,
  }
}

export const isLiveFresh = (live: LiveState | null) =>
  !!live && (Date.now() - parseDate(live.updated).getTime()) / 1000 <= THRESHOLDS.liveStaleSeconds

/** Overall status: live state when available, minute history otherwise. Checks are newest first. */
export function computeStatus(checks: NetworkCheck[], live: LiveState | null = null): Status {
  if (isLiveFresh(live)) return liveStatus(checks, live!)
  const latest = checks[0]
  if (!latest) return status('pending', ['La première mesure arrive dans quelques secondes.'])

  if (!latest.online) {
    const since = checks.find((c) => c.online)
    return status('down', [since ? `Plus d’accès à internet depuis ${formatTime(nextAfter(checks, since).created)}.` : 'Internet est injoignable.'])
  }

  let { quality, reasons } = grade({
    latencyMs: latest.latency_ms,
    jitterMs: latest.jitter_ms,
    lossPct: latest.loss_pct,
    downloadMbps: recentDownload(checks),
  })
  // Old figures or a recent outage: the connection cannot be rated better than fair.
  if (minutesAgo(latest.created) > THRESHOLDS.staleMinutes) {
    quality = worse('fair', quality)
    reasons = [...reasons, 'Les mesures sont interrompues.']
  }
  const lastOutage = checks.find((c) => !c.online)
  if (lastOutage && minutesAgo(lastOutage.created) < THRESHOLDS.recoveredMinutes) {
    quality = worse('fair', quality)
    reasons = [...reasons, `Coupure récente, connexion rétablie à ${formatTime(nextAfter(checks, lastOutage).created)}.`]
  }
  return status(quality, reasons)
}

function liveStatus(checks: NetworkCheck[], live: LiveState): Status {
  const box = live.box
  if (box && box.link && box.link !== 'Up') return status('down', ['La box n’a plus de signal sur la ligne.'])
  if (box && box.connection && box.connection !== 'Connected') return status('down', ['La box n’est plus connectée à internet.'])
  if (!live.online) return status('down', ['Internet ne répond plus.'])

  const { jitterMs, lossPct } = liveStats(live)
  let { quality, reasons } = grade({ latencyMs: live.latency_ms, jitterMs, lossPct, downloadMbps: recentDownload(checks) })
  const outage = live.samples.slice().reverse().find((s) => !s.online)
  const lastOutage = outage ? outage.t : checks.find((c) => !c.online)?.created
  if (lastOutage && minutesAgo(lastOutage) < THRESHOLDS.recoveredMinutes) {
    quality = worse('fair', quality)
    reasons = [...reasons, `Coupure récente (${formatTime(lastOutage)}).`]
  }
  return status(quality, reasons)
}

/** "24 j 3 h", "5 h 12 min", "8 min". */
export function formatDuration(seconds: number) {
  const d = Math.floor(seconds / 86400)
  const h = Math.floor((seconds % 86400) / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  if (d) return `${d} j ${h} h`
  if (h) return `${h} h ${m} min`
  return `${m} min`
}

/** The measurement just after `c` in time (checks are newest first). */
function nextAfter(checks: NetworkCheck[], c: NetworkCheck) {
  const i = checks.indexOf(c)
  return i > 0 ? checks[i - 1] : c
}

/** Share of measurements online over the period, in %. */
export function availability(checks: NetworkCheck[]) {
  if (!checks.length) return null
  return (checks.filter((c) => c.online).length / checks.length) * 100
}

/** Worst level per time slot over the last `hours`, oldest first; null = no data. */
export function timeline(checks: NetworkCheck[], hours = 24, slots = 48): (Level | null)[] {
  const end = Date.now()
  const size = (hours * 3600000) / slots
  const out: (Level | null)[] = Array(slots).fill(null)
  const rank: Record<Level, number> = { ok: 0, warn: 1, down: 2 }
  for (const c of checks) {
    let i = Math.floor((parseDate(c.created).getTime() - (end - hours * 3600000)) / size)
    // "Now" and slight server/browser clock drift belong to the last slot.
    if (i >= slots && i <= slots + 10) i = slots - 1
    if (i < 0 || i >= slots) continue
    const lvl = checkLevel(c)
    if (out[i] === null || rank[lvl] > rank[out[i]!]) out[i] = lvl
  }
  return out
}

export const fmt = (n: number, digits = 0) =>
  n.toLocaleString('fr-FR', { maximumFractionDigits: digits, minimumFractionDigits: 0 })

export const formatTime = (s: string) =>
  parseDate(s).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }).replace(':', ' h ')

export function relative(s: string) {
  const m = Math.round(minutesAgo(s))
  if (m < 1) return 'à l’instant'
  if (m < 60) return `il y a ${m} min`
  const h = Math.floor(m / 60)
  return h < 24 ? `il y a ${h} h` : `le ${parseDate(s).toLocaleDateString('fr-FR')}`
}
