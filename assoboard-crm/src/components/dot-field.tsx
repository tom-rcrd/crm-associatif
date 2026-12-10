/**
 * Background of very fine, faint, closely spaced dots for the main area: an even grid, no fades.
 * Purely decorative: sits behind the content and ignores the pointer.
 */
export function DotField({ spacing = 14 }: { spacing?: number }) {
  const dots = `radial-gradient(circle at center, hsl(var(--foreground) / 0.15) 0.5px, transparent 0.8px) 0 0 / ${spacing}px ${spacing}px`

  return <div aria-hidden="true" className="pointer-events-none absolute inset-0" style={{ background: dots }} />
}
