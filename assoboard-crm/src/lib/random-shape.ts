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
 * The two sides lean in opposite directions and by different amounts (say the left side moves out
 * by 10 going down, the right side by 8): the shape widens towards its bottom or its top, never a
 * parallelogram, never two flat sides. Which way it widens and which side leans more are drawn
 * from `key`, as are the corners pushed down from the top or up from the bottom. Corners stay
 * within 1.5% across and 7% down, so the height of the shape does not change.
 * `tilt` forces the direction ('up': the right end rises, 'down': it drops), for elements that
 * sit together and must not all lean the same way; otherwise it is drawn from `key` too.
 * `across` scales how far the corners move sideways (1 = up to 1.5% of the width).
 * Read by the `.shape-hover` and `.tilt-hover` rules in index.css.
 */
export function shapeFor(key: string, tiltScale = 1, tilt?: 'up' | 'down', across = 1): CSSProperties {
  const rand = seeded(hash(key))
  const round = (n: number) => +n.toFixed(1)
  const big = (max: number) => round(max * (0.7 + rand() * 0.3)) // 70–100% of the room
  const small = (max: number) => round(max * rand() * 0.2) // 0–20% of the room
  // Room across, in % of the width: `across` shrinks it for wide elements, where 1.5% is a steep side.
  const side = 1.5 * across
  // Between 0.5 and 1 degree either way: never so close to 0 that the hover looks static.
  const drawn = rand() < 0.5 ? -1 : 1
  const sign = tilt === 'up' ? -1 : tilt === 'down' ? 1 : drawn
  const degrees = (sign * (0.5 + rand() * 0.5) * tiltScale).toFixed(2)

  // Down from the top / up from the bottom: one side has its deep corner at one end, the other side
  // at the opposite end. Drawn in the same order as the earlier shapes, so every element keeps the
  // same top and bottom edges (the `skip()` calls stand for insets across that are now drawn below).
  const skip = () => rand()
  const deepOnLeft = rand() < 0.5
  const deepAtTop = rand() < 0.5
  let deepSide: [number, number] // [top, bottom] of the side with the deeper corner
  if (deepAtTop) { skip(); const t = big(7); skip(); deepSide = [t, small(7)] }
  else { skip(); const t = small(7); skip(); deepSide = [t, big(7)] }
  skip()
  const otherSide: [number, number] = deepAtTop ? [small(7), big(7)] : [big(7), small(7)]
  skip()
  const [leftY, rightY] = deepOnLeft ? [deepSide, otherSide] : [otherSide, deepSide]

  // Across: both sides lean, in opposite directions and by different amounts, so the shape widens
  // towards one end. One side leans 60–100% of the room, the other 60–90% of that.
  const widensDown = rand() < 0.5
  const leftLeansMore = rand() < 0.5
  const strong = round(side * (0.6 + rand() * 0.4))
  const weak = round(strong * (0.6 + rand() * 0.3))
  const [leftX, rightX] = leftLeansMore ? [strong, weak] : [weak, strong]
  // The narrow end is pulled in; the wide end stays at the edges.
  const [tlX, blX, trX, brX] = widensDown ? [leftX, 0, rightX, 0] : [0, leftX, 0, rightX]

  const shape = `polygon(${tlX}% ${leftY[0]}%, ${100 - trX}% ${rightY[0]}%, ${100 - brX}% ${100 - rightY[1]}%, ${blX}% ${100 - leftY[1]}%)`
  return { '--tilt': `${degrees}deg`, '--shape': shape } as CSSProperties
}

/** Hover shape for a component instance: drawn once from its React id, so it stays the same. */
export function useShape(tiltScale = 1): CSSProperties {
  const id = useId()
  return useMemo(() => shapeFor(id, tiltScale), [id, tiltScale])
}
