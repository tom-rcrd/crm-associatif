// Internet connection measurements for the "Connexion internet" widget.
// Loaded with require() from network.pb.js: PocketBase runs each hook handler in an
// isolated context, so shared code has to live in a module.

const PING_TARGETS = ['1.1.1.1', '8.8.8.8'] // Cloudflare and Google public DNS
const PING_COUNT = 4
const SPEED_HOST = 'https://speed.cloudflare.com'
const FALLBACK_URL = 'https://www.google.com/generate_204'
const RETENTION_DAYS = 7
const SPEED_MIN_INTERVAL_MS = 5 * 60 * 1000
const RUNNING_KEY = 'network:speedtest-running'

const isWindows = () => $os.getenv('OS') === 'Windows_NT'

/** ICMP ping a host; returns the round-trip times (ms) of the replies received. */
function pingHost(host, count = PING_COUNT, timeoutMs = 2000) {
  const args = isWindows()
    ? ['-n', String(count), '-w', String(timeoutMs), host]
    : ['-c', String(count), '-W', String(Math.max(1, Math.ceil(timeoutMs / 1000))), host]
  let out = ''
  try {
    out = toString($os.cmd('ping', ...args).combinedOutput())
  } catch (e) {
    return [] // non-zero exit: no reply at all
  }
  // Windows (any language) prints "temps=12 ms" / "time<1ms", Linux "time=12.3 ms".
  const times = []
  const re = /(?:time|temps|zeit|tiempo)[=<]\s*([\d.,]+)\s*ms/gi
  let m
  while ((m = re.exec(out)) !== null) times.push(parseFloat(m[1].replace(',', '.')))
  return times
}

const median = (xs) => {
  const s = xs.slice().sort((a, b) => a - b)
  const mid = Math.floor(s.length / 2)
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2
}

/** Mean absolute difference between consecutive samples. */
const jitter = (xs) => {
  if (xs.length < 2) return 0
  let sum = 0
  for (let i = 1; i < xs.length; i++) sum += Math.abs(xs[i] - xs[i - 1])
  return sum / (xs.length - 1)
}

const round1 = (x) => Math.round(x * 10) / 10

/** Latency, jitter, packet loss and online state. */
function measurePing() {
  const times = []
  for (const host of PING_TARGETS) times.push(...pingHost(host))
  const sent = PING_TARGETS.length * PING_COUNT
  const loss = round1(((sent - times.length) / sent) * 100)

  if (times.length > 0) {
    return { online: true, latency_ms: round1(median(times)), jitter_ms: round1(jitter(times)), loss_pct: loss, error: '' }
  }

  // Some networks block ping: check plain web access before declaring the connection down.
  try {
    const res = $http.send({ url: FALLBACK_URL, method: 'GET', timeout: 5 })
    if (res.statusCode >= 200 && res.statusCode < 400) {
      return { online: true, latency_ms: null, jitter_ms: null, loss_pct: null, error: 'Ping bloqué sur ce réseau : latence indisponible' }
    }
    return { online: false, latency_ms: null, jitter_ms: null, loss_pct: 100, error: `Internet injoignable (HTTP ${res.statusCode})` }
  } catch (e) {
    return { online: false, latency_ms: null, jitter_ms: null, loss_pct: 100, error: 'Internet injoignable' }
  }
}

/**
 * Measures throughput on at least ~2 s of transfer. Transfers grow from a small
 * probe up to the per-request cap (Cloudflare refuses downloads of 100 MB or
 * more); on very fast lines, capped transfers are repeated and summed.
 * Only transfers at the final size count. Returns Mbit/s.
 */
function measureTransfer(kind) {
  let bytes = kind === 'down' ? 10e6 : 5e6
  const max = kind === 'down' ? 45e6 : 25e6 // moderate caps keep memory low on small kit hardware
  let totalBytes = 0
  let totalMs = 0
  for (let i = 0; i < 12; i++) {
    const start = Date.now()
    const res = kind === 'down'
      ? $http.send({ url: `${SPEED_HOST}/__down?bytes=${bytes}`, timeout: 60 })
      : $http.send({ url: `${SPEED_HOST}/__up`, method: 'POST', body: '0'.repeat(bytes), headers: { 'Content-Type': 'application/octet-stream' }, timeout: 60 })
    const ms = Math.max(Date.now() - start, 1)
    if (res.statusCode !== 200) throw new Error(`HTTP ${res.statusCode}`)
    totalBytes += bytes
    totalMs += ms
    if (totalMs >= 2000) break
    const next = Math.min(max, Math.ceil((bytes * 3000) / ms))
    if (next > bytes) {
      // Too short to be reliable: restart the measurement at the larger size.
      bytes = next
      totalBytes = 0
      totalMs = 0
    }
  }
  return round1((totalBytes * 8) / 1e6 / (totalMs / 1000))
}

function save(kind, data) {
  const record = new Record($app.findCollectionByNameOrId('network_checks'))
  record.set('kind', kind)
  for (const key of Object.keys(data)) record.set(key, data[key])
  $app.save(record)
  return record
}

function lastSpeedTestAt() {
  const rows = $app.findRecordsByFilter('network_checks', "kind = 'speed'", '-created', 1, 0)
  return rows.length ? new Date(rows[0].getString('created').replace(' ', 'T')).getTime() : 0
}

const isSpeedTestRunning = () => !!$app.store().get(RUNNING_KEY)

function runSpeedTest() {
  if (isSpeedTestRunning()) throw new Error('already-running')
  $app.store().set(RUNNING_KEY, true)
  try {
    const ping = measurePing()
    if (!ping.online) return save('speed', Object.assign({}, ping, { download_mbps: null, upload_mbps: null }))
    let download = null
    let upload = null
    let error = ping.error
    try { download = measureTransfer('down') } catch (e) { error = `Test de téléchargement échoué : ${e}` }
    try { upload = measureTransfer('up') } catch (e) { error = `Test d’envoi échoué : ${e}` }
    return save('speed', Object.assign({}, ping, { download_mbps: download, upload_mbps: upload, error }))
  } finally {
    $app.store().remove(RUNNING_KEY)
  }
}

function pruneOld() {
  const cutoff = new Date(Date.now() - RETENTION_DAYS * 86400000).toISOString().replace('T', ' ')
  $app.db().newQuery('DELETE FROM network_checks WHERE created < {:cutoff}').bind({ cutoff }).execute()
}

// ---------------------------------------------------------------------------
// Live sampling: every second a ping (box state every 5 s), pushed to the
// network_live record (clients get it through realtime). Each minute the
// samples are summarised into network_checks for the 24 h history.
// ---------------------------------------------------------------------------

const LIVE_ID = 'networklive0001'
const LIVE_INTERVAL_MS = 1000
const LIVE_WINDOW = 300   // samples kept for the live curve: 5 minutes
const BOX_EVERY = 5       // the box's UPnP service is slow: read it every 5 samples
const DOWN_AFTER = 3      // consecutive lost pings before checking whether internet is down
const IGD_TTL_MS = 10 * 60 * 1000
const MAX32 = 4294967295
const store = () => $app.store()
// The shared store outlives a single JS runtime (hooks run on a pool of runtimes),
// so values are kept as JSON text, never as JS objects.
const sget = (key, fallback) => {
  const raw = store().get(key)
  return raw ? JSON.parse(raw) : fallback
}
const sset = (key, value) => store().set(key, JSON.stringify(value))

/** One quick ping (fits in the 1 s cadence). Returns ms or null. */
function pingOnce() {
  const t = pingHost(PING_TARGETS[0], 1, 800)
  return t.length ? t[0] : null
}

function webReachable() {
  try {
    const res = $http.send({ url: FALLBACK_URL, timeout: 3 })
    return res.statusCode >= 200 && res.statusCode < 400
  } catch (e) {
    return false
  }
}

const tagValue = (xml, tag) => (xml.match(new RegExp(`<${tag}>([^<]*)</${tag}>`)) || [])[1] || ''

/** Reads the box description: model and SOAP control URLs. */
function describeIgd(location) {
  const res = $http.send({ url: location, timeout: 3 })
  if (res.statusCode !== 200) return null
  const xml = toString(res.body)
  const origin = (location.match(/^https?:\/\/[^/]+/) || [''])[0]
  const dir = location.replace(/[^/]*$/, '')
  const services = []
  const re = /<service>([\s\S]*?)<\/service>/g
  let m
  while ((m = re.exec(xml)) !== null) {
    const ctrl = tagValue(m[1], 'controlURL')
    services.push({
      type: tagValue(m[1], 'serviceType'),
      ctrl: /^https?:/.test(ctrl) ? ctrl : ctrl.charAt(0) === '/' ? origin + ctrl : dir + ctrl,
    })
  }
  const model = [tagValue(xml, 'manufacturer'), tagValue(xml, 'modelName')].filter(Boolean).join(' ')
  return services.length ? { model, services } : null
}

/** Finds the box over UPnP (cached 10 min). Discovery runs in node: hooks cannot multicast. */
function findIgd(hooksDir) {
  const cached = sget('network:igd', null)
  if (cached && Date.now() - cached.at < IGD_TTL_MS) return cached.igd
  let igd = null
  try {
    const found = JSON.parse(toString($os.cmd('node', `${hooksDir}/network/ssdp.mjs`).output()) || '{}')
    if (found.location) igd = describeIgd(found.location)
  } catch (e) {
    igd = null // node missing, no UPnP box, or UPnP disabled
  }
  sset('network:igd', { igd, at: Date.now() })
  return igd
}

function soap(igd, serviceFragment, action) {
  const svc = igd.services.find((s) => s.type.indexOf(serviceFragment) !== -1)
  if (!svc) return null
  const body = `<?xml version="1.0"?><s:Envelope xmlns:s="http://schemas.xmlsoap.org/soap/envelope/" s:encodingStyle="http://schemas.xmlsoap.org/soap/encoding/"><s:Body><u:${action} xmlns:u="${svc.type}"/></s:Body></s:Envelope>`
  try {
    const res = $http.send({
      url: svc.ctrl,
      method: 'POST',
      body,
      headers: { 'Content-Type': 'text/xml; charset="utf-8"', SOAPAction: `"${svc.type}#${action}"` },
      timeout: 3,
    })
    if (res.statusCode !== 200) return null
    const out = {}
    const re = /<(New\w+)>([^<]*)<\/\1>/g
    const text = toString(res.body)
    let m
    while ((m = re.exec(text)) !== null) out[m[1]] = m[2]
    return out
  } catch (e) {
    return null
  }
}

/** Box state and raw traffic counters; null when the box does not answer. */
function readBox(igd) {
  const status = soap(igd, 'WANIPConnection', 'GetStatusInfo') || soap(igd, 'WANPPPConnection', 'GetStatusInfo')
  const link = soap(igd, 'WANCommonInterfaceConfig', 'GetCommonLinkProperties')
  const rx = soap(igd, 'WANCommonInterfaceConfig', 'GetTotalBytesReceived')
  const tx = soap(igd, 'WANCommonInterfaceConfig', 'GetTotalBytesSent')
  if (!status && !link && !rx && !tx) return null
  return {
    model: igd.model,
    connection: status ? status.NewConnectionStatus || '' : '',
    link: link ? link.NewPhysicalLinkStatus || '' : '',
    uptime_s: status && status.NewUptime ? parseInt(status.NewUptime, 10) : null,
    rxBytes: rx ? parseFloat(rx.NewTotalBytesReceived) : NaN,
    txBytes: tx ? parseFloat(tx.NewTotalBytesSent) : NaN,
  }
}

/**
 * Current traffic from two counter readings. Handles 32-bit wrap-around and
 * flags boxes whose counters are saturated or frozen (they would always read 0).
 */
function trafficRate(box, now) {
  const state = sget('network:traffic', { prev: null, still: 0 })
  const unsupported = { traffic_supported: false, rx_mbps: null, tx_mbps: null }
  if (!box || isNaN(box.rxBytes) || isNaN(box.txBytes)) return unsupported
  if (box.rxBytes >= MAX32 && box.txBytes >= MAX32) return unsupported // saturated counters

  const prev = state.prev
  state.prev = { rx: box.rxBytes, tx: box.txBytes, t: now }
  let result = { traffic_supported: true, rx_mbps: null, tx_mbps: null }
  if (prev) {
    let drx = box.rxBytes - prev.rx
    let dtx = box.txBytes - prev.tx
    if (prev.rx <= MAX32 && drx < 0) drx += MAX32 + 1 // 32-bit wrap
    if (prev.tx <= MAX32 && dtx < 0) dtx += MAX32 + 1
    state.still = drx === 0 && dtx === 0 ? state.still + 1 : 0
    const secs = (now - prev.t) / 1000
    if (drx >= 0 && dtx >= 0 && secs > 0) {
      result = { traffic_supported: true, rx_mbps: round1((drx * 8) / 1e6 / secs), tx_mbps: round1((dtx * 8) / 1e6 / secs) }
    }
  }
  // Our own pings cross the box every 5 s: counters that never move are broken.
  if (state.still >= 6) result = unsupported
  sset('network:traffic', state)
  return result
}

/**
 * One live sample. `ctx` carries state across samples of the minute: last box
 * reading, consecutive lost pings, and the current online verdict. A lost ping
 * alone is not an outage: only DOWN_AFTER in a row, confirmed by a web check.
 */
function liveSample(igd, ctx, i) {
  const now = Date.now()
  const busy = isSpeedTestRunning()
  const latency = busy ? null : pingOnce()

  if (igd && i % BOX_EVERY === 0) {
    const box = readBox(igd)
    ctx.boxReads++
    if (box) {
      ctx.boxOk++
      ctx.box = Object.assign(
        { model: box.model, connection: box.connection, link: box.link, uptime_s: box.uptime_s },
        trafficRate(box, now)
      )
    } else {
      ctx.box = null
    }
  }

  if (latency !== null) {
    ctx.fails = 0
    ctx.online = true
  } else if (!busy) {
    ctx.fails++
    if (ctx.fails >= DOWN_AFTER && now - ctx.lastWebCheck >= 5000) {
      ctx.lastWebCheck = now
      ctx.online = webReachable() // reachable: ping is just lossy or blocked
    }
  }
  const boxDown = !!ctx.box && ctx.box.connection !== '' && ctx.box.connection !== 'Connected'

  return { t: new Date(now).toISOString(), ms: latency, busy, online: ctx.online && !boxDown, box: ctx.box }
}

function writeLive(sample, samples) {
  let record
  try {
    record = $app.findRecordById('network_live', LIVE_ID)
  } catch (e) {
    record = new Record($app.findCollectionByNameOrId('network_live'))
    record.set('id', LIVE_ID)
  }
  record.set('online', sample.online)
  record.set('latency_ms', sample.ms)
  record.set('samples', samples)
  record.set('box', sample.box)
  $app.save(record)
}

/** Summary of one minute of live samples, for the 24 h history. */
function summarise(samples) {
  const pinged = samples.filter((s) => !s.busy)
  const times = pinged.filter((s) => s.ms !== null).map((s) => s.ms)
  const online = samples.every((s) => s.online)
  const lost = pinged.length ? round1(((pinged.length - times.length) / pinged.length) * 100) : 0
  return {
    online,
    latency_ms: times.length ? round1(median(times)) : null,
    jitter_ms: times.length ? round1(jitter(times)) : null,
    loss_pct: lost,
    error: online ? '' : 'Internet injoignable',
  }
}

/** Runs for one minute (started by cron): a sample every second, then the minute summary. */
function runLiveMinute(hooksDir) {
  if (store().get('network:live-running')) return
  store().set('network:live-running', true)
  try {
    const igd = findIgd(hooksDir)
    const recent = sget('network:samples', []) // slim {t, ms, online} entries for the curve
    const ctx = sget('network:live-ctx', { box: null, fails: 0, online: true, lastWebCheck: 0 })
    ctx.boxReads = 0
    ctx.boxOk = 0
    const minute = []
    const start = Date.now()
    for (let i = 0; i < 60000 / LIVE_INTERVAL_MS; i++) {
      const target = start + i * LIVE_INTERVAL_MS
      const wait = target - Date.now()
      if (wait > 0) sleep(wait)
      else if (-wait > LIVE_INTERVAL_MS) continue // running late (slow ping/box): skip this tick
      if (Date.now() - start > 58500) break
      const sample = liveSample(igd, ctx, i)
      minute.push(sample)
      recent.push({ t: sample.t, ms: sample.ms, online: sample.online })
      while (recent.length > LIVE_WINDOW) recent.shift()
      writeLive(sample, recent)
    }
    sset('network:samples', recent)
    sset('network:live-ctx', { box: ctx.box, fails: ctx.fails, online: ctx.online, lastWebCheck: ctx.lastWebCheck })
    // Box stopped answering (rebooted, new address): rediscover next minute.
    if (igd && ctx.boxReads > 0 && ctx.boxOk === 0) store().remove('network:igd')
    if (minute.length) save('ping', summarise(minute))
  } finally {
    store().remove('network:live-running')
  }
}

module.exports = { runLiveMinute, runSpeedTest, pruneOld, lastSpeedTestAt, isSpeedTestRunning, SPEED_MIN_INTERVAL_MS }
