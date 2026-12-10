import * as React from 'react'
import { cn } from '@/lib/utils'
import { useShape } from '@/lib/random-shape'

/** Required-field mark. */
export function Req() {
  return <span className="ml-0.5 text-signal" aria-hidden="true">*</span>
}

export function PageHeader({ title, description, children }: { title: string; description?: string; children?: React.ReactNode }) {
  return (
    <header className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
      <div className="space-y-3">
        <h1 className="text-5xl font-medium leading-[0.95] tracking-[-0.04em] md:text-7xl">{title}</h1>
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

/** Underlined text action. Renders a link when href is given. */
export const TextAction = React.forwardRef<
  HTMLButtonElement,
  React.ButtonHTMLAttributes<HTMLButtonElement> & { href?: string; download?: string; external?: boolean; tone?: 'default' | 'danger' }
>(function TextAction({ href, download, external, tone = 'default', className, children, ...props }, ref) {
  const shape = useShape()
  const cls = cn(
    'shape-hover relative [--band-inset:-3px_-6px] inline-flex items-center whitespace-nowrap text-sm underline decoration-current/40 underline-offset-4 hover:decoration-current focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50',
    tone === 'danger' ? 'text-signal-ink' : 'text-foreground',
    className
  )
  if (href) {
    return (
      <a href={href} download={download} className={cls} style={shape} {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>
        {children}
      </a>
    )
  }
  return <button ref={ref} type="button" className={cls} style={shape} {...props}>{children}</button>
})

/** Full-width message band (errors in signal, confirmations in violet). */
export function Band({ tone, children }: { tone: 'signal' | 'violet'; children: React.ReactNode }) {
  return (
    <p role={tone === 'signal' ? 'alert' : 'status'} className={cn('px-3 py-2 text-sm text-foreground', tone === 'signal' ? 'bg-signal' : 'bg-violet')}>
      {children}
    </p>
  )
}

/** "Plus de détails" toggle; the open/closed choice is remembered on this device under `storageKey`. */
export function Disclosure({ storageKey, children }: { storageKey: string; children: React.ReactNode }) {
  const key = `aboard:${storageKey}`
  const id = React.useId()
  const [open, setOpen] = React.useState(() => localStorage.getItem(key) === 'open')
  // Full-width band: a quarter of the usual tilt is enough.
  const shape = useShape(0.25)
  const toggle = () => {
    setOpen((o) => {
      localStorage.setItem(key, o ? 'closed' : 'open')
      return !o
    })
  }
  return (
    <>
      <button
        type="button"
        onClick={toggle}
        aria-expanded={open}
        aria-controls={id}
        className="shape-hover relative flex w-full items-center justify-between px-4 py-2.5 text-sm [--band-inset:0px] [--rest:hsl(var(--panel))] focus-visible:outline-none"
        style={shape}
      >
        {open ? 'Moins de détails' : 'Plus de détails'}
        {/* The "+" of the reference bands; it turns into a cross when open. */}
        <span aria-hidden="true" className={cn('text-lg font-medium leading-none transition-transform duration-200', open && 'rotate-45')}>+</span>
      </button>
      {open && <div id={id} className="pt-3">{children}</div>}
    </>
  )
}
