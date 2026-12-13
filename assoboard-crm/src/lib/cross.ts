import type { CSSProperties } from 'react'
import { shapeFor } from './random-shape'

/**
 * The cross that closes or deletes, drawn the same everywhere: muted at rest, then the text darkens
 * and a red band (tilted shape) shows behind it only when pointed at, focused or asking to confirm.
 */
export const CROSS =
  'shape-hover relative -mr-1 -mt-1 flex shrink-0 cursor-pointer items-center gap-1.5 px-2.5 py-2 text-sm text-muted-foreground transition-colors [--band-inset:0px] hover:text-foreground focus-visible:text-foreground focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50 data-[active=true]:text-foreground'

/** The band's shape (stable per key) and its red colour. */
export const crossStyle = (key: string) =>
  ({ ...shapeFor(key), '--violet': 'var(--red)' }) as CSSProperties
