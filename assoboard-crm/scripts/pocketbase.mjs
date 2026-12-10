#!/usr/bin/env node
// Cross-platform PocketBase helper for the aBoard kit.
//   node scripts/pocketbase.mjs setup   → download the PocketBase binary for this machine (checksum verified)
//   node scripts/pocketbase.mjs <args>  → run PocketBase from the pocketbase/ folder with <args>
import { spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, writeFileSync, mkdirSync, rmSync, chmodSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { execFileSync } from 'node:child_process'

const VERSION = '0.40.6'
const PB_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'pocketbase')
const BIN = join(PB_DIR, process.platform === 'win32' ? 'pocketbase.exe' : 'pocketbase')

function assetName() {
  const os = { win32: 'windows', darwin: 'darwin', linux: 'linux' }[process.platform]
  const arch = { x64: 'amd64', arm64: 'arm64', arm: 'armv7' }[process.arch]
  if (!os || !arch) throw new Error(`Plateforme non prise en charge : ${process.platform}/${process.arch}`)
  return `pocketbase_${VERSION}_${os}_${arch}.zip`
}

async function setup() {
  if (existsSync(BIN)) {
    console.log(`PocketBase est déjà installé (${BIN}).`)
    return
  }
  const asset = assetName()
  const base = `https://github.com/pocketbase/pocketbase/releases/download/v${VERSION}`
  console.log(`Téléchargement de ${asset}…`)

  const [zip, sums] = await Promise.all([
    fetch(`${base}/${asset}`).then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.arrayBuffer() }),
    fetch(`${base}/checksums.txt`).then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.text() }),
  ])
  const expected = sums.split('\n').find((l) => l.trim().endsWith(asset))?.split(/\s+/)[0]
  const actual = createHash('sha256').update(Buffer.from(zip)).digest('hex')
  if (!expected || expected !== actual) throw new Error('Somme de contrôle invalide : téléchargement refusé.')

  mkdirSync(PB_DIR, { recursive: true })
  const zipPath = join(PB_DIR, asset)
  writeFileSync(zipPath, Buffer.from(zip))
  try {
    const file = process.platform === 'win32' ? 'pocketbase.exe' : 'pocketbase'
    if (process.platform === 'win32') {
      execFileSync('powershell', ['-NoProfile', '-Command',
        `Add-Type -A System.IO.Compression.FileSystem; $z=[IO.Compression.ZipFile]::OpenRead('${zipPath}'); ` +
        `[IO.Compression.ZipFileExtensions]::ExtractToFile(($z.Entries | ? Name -eq '${file}'), '${BIN}', $true); $z.Dispose()`])
    } else {
      execFileSync('unzip', ['-o', '-q', zipPath, file, '-d', PB_DIR])
      chmodSync(BIN, 0o755)
    }
  } finally {
    rmSync(zipPath, { force: true })
  }
  console.log(`PocketBase ${VERSION} installé et vérifié.`)
}

function run(args) {
  if (!existsSync(BIN)) {
    console.error('PocketBase n’est pas installé. Lancez d’abord : npm run setup')
    process.exit(1)
  }
  const child = spawn(BIN, args, { cwd: PB_DIR, stdio: 'inherit' })
  child.on('exit', (code) => process.exit(code ?? 0))
}

const [cmd, ...rest] = process.argv.slice(2)
if (cmd === 'setup') {
  setup().catch((e) => { console.error(e.message); process.exit(1) })
} else {
  run([cmd, ...rest].filter(Boolean))
}
