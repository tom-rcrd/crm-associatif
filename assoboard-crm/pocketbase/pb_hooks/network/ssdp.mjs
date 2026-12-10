// Finds the internet box (UPnP Internet Gateway Device) on the local network.
// Run by lib.js through `node`: PocketBase hooks cannot send UDP multicast themselves.
// Prints JSON: { "location": "<description URL>", "server": "<box software>" } or {}.
import dgram from 'node:dgram'

const TARGETS = [
  'urn:schemas-upnp-org:device:InternetGatewayDevice:2',
  'urn:schemas-upnp-org:device:InternetGatewayDevice:1',
]
const found = []
const socket = dgram.createSocket({ type: 'udp4', reuseAddr: true })

socket.on('message', (msg) => {
  const text = msg.toString()
  const header = (name) => (text.match(new RegExp(`^${name}:\\s*(.*)$`, 'im')) || [])[1]?.trim()
  const st = header('ST') || ''
  const location = header('LOCATION')
  if (location && TARGETS.includes(st)) found.push({ location, server: header('SERVER') || '', st })
})

socket.on('error', () => finish())

socket.bind(0, () => {
  for (const st of TARGETS) {
    const query = `M-SEARCH * HTTP/1.1\r\nHOST: 239.255.255.250:1900\r\nMAN: "ssdp:discover"\r\nMX: 2\r\nST: ${st}\r\n\r\n`
    socket.send(Buffer.from(query), 1900, '239.255.255.250')
  }
})

const timer = setTimeout(finish, 3000)

function finish() {
  clearTimeout(timer)
  // Prefer IGD v2 when both answer.
  const best = found.sort((a, b) => b.st.localeCompare(a.st))[0]
  process.stdout.write(JSON.stringify(best ? { location: best.location, server: best.server } : {}))
  try { socket.close() } catch { /* already closed */ }
}
