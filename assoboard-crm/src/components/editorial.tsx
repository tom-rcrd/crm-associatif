import * as React from 'react'
import { cn } from '@/lib/utils'
import { useShape } from '@/lib/random-shape'

/** Required-field mark. */
export function Req() {
  return <span className="ml-0.5 text-signal" aria-hidden="true">*</span>
}

export function PageHeader({ title, description, children }: { title: string; description?: string; children?: React.ReactNode }) {
  // Pulled closer to what follows: pages space their blocks by 3rem, the title sits 1.75rem above the content.
  return (
    <header className="-mb-5 flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
      <div className="space-y-3">
        {/* Pulled up by the empty space its line leaves above the letters, so the top of the letters
            sits as far from the box's top as their left edge from its side. */}
        <h1 className="-mt-[0.11em] text-5xl font-medium leading-[0.95] tracking-[-0.04em] md:text-7xl">{title}</h1>
        {description && <p className="max-w-xl text-base text-muted-foreground">{description}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-3">{children}</div>}
    </header>
  )
}

/** Section with a small heading; spacing does the separating, no rules. */
export function Section({ title, aside, className, children }: {
  title: string
  aside?: React.ReactNode
  className?: string
  children: React.ReactNode
}) {
  return (
    <section className={className}>
      <div className="mb-4 flex items-baseline justify-between gap-4">
        <h2 className="text-xl font-medium tracking-tight">{title}</h2>
        {aside && <div className="text-sm text-muted-foreground">{aside}</div>}
      </div>
      {children}
    </section>
  )
}

const ROLL = 'col-start-1 row-start-1 [transition:transform_350ms_cubic-bezier(0.22,1,0.36,1)] motion-reduce:[transition:none]'

/**
 * Hover effect for small text elements, in place of the violet band: on hover, keyboard focus or
 * menu highlight of the nearest `group`, the text rolls up and a violet copy rolls in from below.
 * `textClassName` styles both copies (an underline, say: inline-grid does not pass decorations on);
 * `hoverClassName` colours the incoming one. The copy is hidden from screen readers.
 */
export function RollText({ children, textClassName, hoverClassName = 'text-violet-ink' }: {
  children: React.ReactNode
  textClassName?: string
  hoverClassName?: string
}) {
  // Bottom padding (cancelled by the negative margin) leaves room for underlines; the hidden copies
  // wait 120% away so none of them peeks into that room.
  return (
    <span className="inline-grid overflow-hidden pb-1 -mb-1 align-bottom">
      <span className={cn(ROLL, textClassName, 'group-hover:-translate-y-[120%] group-focus-visible:-translate-y-[120%] group-data-[highlighted]:-translate-y-[120%]')}>
        {children}
      </span>
      <span aria-hidden="true" className={cn(ROLL, textClassName, hoverClassName, 'translate-y-[120%] group-hover:translate-y-0 group-focus-visible:translate-y-0 group-data-[highlighted]:translate-y-0')}>
        {children}
      </span>
    </span>
  )
}

/** Underlined text action. Renders a link when href is given. Small, so it rolls to violet text instead of showing a band. */
export const TextAction = React.forwardRef<
  HTMLButtonElement,
  React.ButtonHTMLAttributes<HTMLButtonElement> & { href?: string; download?: string; external?: boolean; tone?: 'default' | 'danger' }
>(function TextAction({ href, download, external, tone = 'default', className, children, ...props }, ref) {
  const cls = cn(
    'group relative inline-flex items-center whitespace-nowrap text-sm focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50',
    tone === 'danger' ? 'text-signal-ink' : 'text-foreground',
    className
  )
  // Danger keeps its own colour on hover: violet would read as a safe action.
  const text = (
    <RollText textClassName="underline decoration-current/40 underline-offset-4" hoverClassName={tone === 'danger' ? 'decoration-current' : 'text-violet-ink decoration-current'}>
      {children}
    </RollText>
  )
  if (href) {
    return (
      <a href={href} download={download} className={cls} {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>
        {text}
      </a>
    )
  }
  return <button ref={ref} type="button" className={cls} {...props}>{text}</button>
})

/** Full-width message band (errors in signal, confirmations in violet). */
export function Band({ tone, children }: { tone: 'signal' | 'violet'; children: React.ReactNode }) {
  return (
    <p role={tone === 'signal' ? 'alert' : 'status'} className={cn('px-3 py-2 text-sm text-foreground', tone === 'signal' ? 'bg-signal' : 'bg-violet')}>
      {children}
    </p>
  )
}

/** Length of the opening slide, in ms (keep in step with the panel's transition below); the scroll follows it for as long. */
const SLIDE_MS = 450
/** Room kept above the toggle when the scroll follows. */
const GAP = 16
/**
 * Room kept below the opened panel: the dashboard box's 20px padding, the page box's 40px and the
 * page's own 40px bottom padding. Where there is less (small screens), the page simply scrolls to its end.
 */
const GAP_BELOW = 100

/** The nearest ancestor that scrolls, or null for the page itself. */
function scrollParent(el: HTMLElement): HTMLElement | null {
  for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
    if (/(auto|scroll)/.test(getComputedStyle(p).overflowY)) return p
  }
  return null
}

/**
 * While the panel slides open, scroll each frame so its bottom stays GAP_BELOW above the bottom of
 * the screen (the browser stops at the end of the page), but never so far that the toggle above it
 * leaves the top: a tall panel must not scroll away its own button.
 */
function followOpening(toggle: HTMLElement, panel: HTMLElement) {
  const scroller = scrollParent(panel)
  const end = performance.now() + SLIDE_MS + 50
  const step = () => {
    const view = scroller ? scroller.getBoundingClientRect() : { top: 0, bottom: window.innerHeight }
    const overflow = panel.getBoundingClientRect().bottom + GAP_BELOW - view.bottom
    const room = toggle.getBoundingClientRect().top - GAP - view.top
    const by = Math.min(overflow, room)
    if (by > 0) {
      if (scroller) scroller.scrollTop += by
      else window.scrollBy(0, by)
    }
    if (performance.now() < end) requestAnimationFrame(step)
  }
  requestAnimationFrame(step)
}

/** "Plus de détails" toggle; the open/closed choice is remembered on this device under `storageKey`. */
export function Disclosure({ storageKey, children }: { storageKey: string; children: React.ReactNode }) {
  const key = `aboard:${storageKey}`
  const id = React.useId()
  const [open, setOpen] = React.useState(() => localStorage.getItem(key) === 'open')
  const toggleRef = React.useRef<HTMLButtonElement>(null)
  const panelRef = React.useRef<HTMLDivElement>(null)
  // Full-width band: a quarter of the usual tilt is enough.
  const shape = useShape(0.25)
  const toggle = () => {
    const next = !open
    setOpen(next)
    localStorage.setItem(key, next ? 'open' : 'closed')
    // Only on a click that opens: a panel already open when the page loads does not scroll it.
    if (next && toggleRef.current && panelRef.current) followOpening(toggleRef.current, panelRef.current)
  }
  return (
    <>
      <button
        ref={toggleRef}
        type="button"
        onClick={toggle}
        aria-expanded={open}
        aria-controls={id}
        className="shape-hover relative flex w-full items-center justify-between px-4 py-2.5 text-sm [--band-inset:0px] [--rest:hsl(var(--background))] focus-visible:outline-none"
        style={shape}
      >
        {/* Both labels share one grid cell and swap by sliding, on the panel's own timing: the text
            rolls up when opening ("Plus" waits above, "Moins" below) and back down when closing.
            Only the current one is read out. */}
        <span className="grid overflow-hidden text-left">
          {[
            { label: 'Plus de détails', shown: !open },
            { label: 'Moins de détails', shown: open },
          ].map(({ label, shown }) => (
            <span
              key={label}
              aria-hidden={!shown}
              className={cn(
                'col-start-1 row-start-1 [transition:transform_450ms_cubic-bezier(0.22,1,0.36,1),opacity_300ms_ease-out] motion-reduce:[transition:none]',
                shown ? 'translate-y-0 opacity-100' : label === 'Plus de détails' ? '-translate-y-full opacity-0' : 'translate-y-full opacity-0'
              )}
            >
              {label}
            </span>
          ))}
        </span>
        {/* The "+" of the reference bands; it turns into a cross when open. */}
        <span aria-hidden="true" className={cn('text-lg font-medium leading-none [transition:transform_450ms_cubic-bezier(0.22,1,0.36,1)] motion-reduce:[transition:none]', open && 'rotate-45')}>+</span>
      </button>
      <Reveal ref={panelRef} id={id} open={open}>
        <div className="pt-3">{children}</div>
      </Reveal>
    </>
  )
}

/**
 * Content that folds away and unfolds smoothly, used by "Plus de détails" and by the dashboard
 * while searching. Always mounted so it can slide: the grid row eases between 0fr and 1fr (the
 * content's own height), and `inert` keeps hidden content out of reach of the keyboard and screen
 * readers. `bleed` leaves room around the content for tilted boxes, which the clipping would cut.
 */
export const Reveal = React.forwardRef<HTMLDivElement, {
  open: boolean
  id?: string
  bleed?: boolean
  className?: string
  children: React.ReactNode
}>(function Reveal({ open, id, bleed, className, children }, ref) {
  return (
    <div
      ref={ref}
      id={id}
      inert={!open}
      className={cn(
        'grid motion-reduce:[transition:none]',
        // Opening: the height unfolds with a long, soft ease-out, and the content fades in slightly
        // after so it does not show up before there is room. Closing: the content fades out first,
        // then the height folds with an ease-in-out, so nothing is seen being squashed.
        open
          ? 'grid-rows-[1fr] opacity-100 [transition:grid-template-rows_450ms_cubic-bezier(0.22,1,0.36,1),opacity_300ms_ease-out_100ms]'
          : 'grid-rows-[0fr] opacity-0 [transition:grid-template-rows_400ms_cubic-bezier(0.65,0,0.35,1),opacity_200ms_ease-in]',
        className
      )}
    >
      {/* relative: hidden elements placed in absolute position inside (the native list Radix keeps
          behind each custom list) are clipped too, instead of stretching the page from a folded panel. */}
      <div className={cn('relative min-h-0 overflow-hidden', bleed && '-m-3')}>
        <div className={cn(bleed && 'p-3')}>{children}</div>
      </div>
    </div>
  )
})
