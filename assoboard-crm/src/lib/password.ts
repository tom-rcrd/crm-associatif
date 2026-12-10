const LOWER = 'abcdefghijkmnopqrstuvwxyz'
const UPPER = 'ABCDEFGHJKLMNPQRSTUVWXYZ'
const DIGITS = '23456789'
const SPECIAL = '!@#$%&*?-_=+'

export const PASSWORD_MIN_LENGTH = 12

export const PASSWORD_CRITERIA: { label: string; test: (pw: string) => boolean }[] = [
  { label: `Au moins ${PASSWORD_MIN_LENGTH} caractères`, test: (pw) => pw.length >= PASSWORD_MIN_LENGTH },
  { label: 'Une lettre majuscule', test: (pw) => /[A-Z]/.test(pw) },
  { label: 'Une lettre minuscule', test: (pw) => /[a-z]/.test(pw) },
  { label: 'Un chiffre', test: (pw) => /\d/.test(pw) },
  { label: 'Un caractère spécial', test: (pw) => /[^A-Za-z0-9]/.test(pw) },
]

export const isPasswordValid = (pw: string) => PASSWORD_CRITERIA.every((c) => c.test(pw))

// Uniform random index in [0, max) using rejection sampling to avoid modulo bias.
function randomIndex(max: number): number {
  const limit = Math.floor(0x100000000 / max) * max
  const buf = new Uint32Array(1)
  do {
    crypto.getRandomValues(buf)
  } while (buf[0] >= limit)
  return buf[0] % max
}

const pick = (chars: string) => chars[randomIndex(chars.length)]

// Look-alike characters (0/O, 1/l/I) are left out of the sets so the password is easy to copy by hand.
export function generatePassword(length = 16): string {
  const all = LOWER + UPPER + DIGITS + SPECIAL
  const chars = [pick(LOWER), pick(UPPER), pick(DIGITS), pick(SPECIAL)]
  while (chars.length < length) chars.push(pick(all))
  for (let i = chars.length - 1; i > 0; i--) {
    const j = randomIndex(i + 1)
    ;[chars[i], chars[j]] = [chars[j], chars[i]]
  }
  return chars.join('')
}
