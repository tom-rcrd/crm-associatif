import { useId, useMemo, type CSSProperties } from 'react'

/** Small deterministic generator (mulberry32), so a given key always draws the same numbers. */
function seeded(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const hash = (text: string) => [...text].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) | 0, 7)

/**
 * The hover shape of one sidebar element: a tilt and four corners nudged inwards. It looks random
 * but is derived from `key`, so each element keeps its own shape on every hover and every visit.
 * `tiltScale` shrinks the tilt for wide elements, where a full tilt would swing too far.
 * Read by the `.shape-hover` rule in index.css.
 */
export function shapeFor(key: string, tiltScale = 1): CSSProperties {
  const rand = seeded(hash(key))
  const nudge = (max: number) => +(rand() * max).toFixed(1)
  // Between 0.5 and 1 degree either way: never so close to 0 that the hover looks static.
  const sign = rand() < 0.5 ? -1 : 1
  const tilt = (sign * (0.5 + rand() * 0.5) * tiltScale).toFixed(2)
  const shape = `polygon(${nudge(1.5)}% ${nudge(7)}%, ${100 - nudge(1.5)}% ${nudge(7)}%, ${100 - nudge(1.5)}% ${100 - nudge(7)}%, ${nudge(1.5)}% ${100 - nudge(7)}%)`
  return { '--tilt': `${tilt}deg`, '--shape': shape } as CSSProperties
}

/** Hover shape for a component instance: drawn once from its React id, so it stays the same. */
export function useShape(tiltScale = 1): CSSProperties {
  const id = useId()
  return useMemo(() => shapeFor(id, tiltScale), [id, tiltScale])
}
