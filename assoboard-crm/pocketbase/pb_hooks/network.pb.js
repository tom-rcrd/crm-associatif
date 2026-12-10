/// <reference path="../pb_data/types.d.ts" />

// Live state: a ping every second and the internet box (UPnP) every 5 s, for one minute,
// pushed to clients in real time, then summarised into the 24 h history.
cronAdd('network-live', '* * * * *', () => {
  const net = require(`${__hooks}/network/lib.js`)
  try {
    net.runLiveMinute(__hooks)
    if (new Date().getMinutes() === 1) net.pruneOld()
  } catch (e) {
    $app.logger().error('network live sampling failed', 'error', String(e))
  }
})

// Download / upload throughput: every 30 minutes (keeps the line free the rest of the time).
cronAdd('network-speedtest', '*/30 * * * *', () => {
  const net = require(`${__hooks}/network/lib.js`)
  try {
    net.runSpeedTest()
  } catch (e) {
    if (String(e).indexOf('already-running') === -1) $app.logger().error('network speed test failed', 'error', String(e))
  }
})

// On-demand speed test from the dashboard ("Tester maintenant"), members only, at most every 5 minutes.
routerAdd('POST', '/api/aboard/network/speedtest', (e) => {
  const net = require(`${__hooks}/network/lib.js`)
  if (net.isSpeedTestRunning()) {
    return e.json(409, { message: 'Un test est déjà en cours.' })
  }
  const waitMs = net.lastSpeedTestAt() + net.SPEED_MIN_INTERVAL_MS - Date.now()
  if (waitMs > 0) {
    return e.json(429, { message: `Dernier test trop récent : réessayez dans ${Math.ceil(waitMs / 60000)} min.` })
  }
  try {
    const record = net.runSpeedTest()
    return e.json(200, record)
  } catch (err) {
    return e.json(500, { message: 'Le test de débit a échoué.' })
  }
}, $apis.requireAuth())
