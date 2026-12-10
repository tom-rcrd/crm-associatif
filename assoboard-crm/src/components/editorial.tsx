import * as React from 'react'
import { cn } from '@/lib/utils'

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
  const cls = cn(
    'inline-flex items-center whitespace-nowrap text-sm underline decoration-current/40 underline-offset-4 hover:decoration-current focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-2 focus-visible:outline-foreground disabled:pointer-events-none disabled:opacity-50',
    tone === 'danger' ? 'text-signal-ink' : 'text-foreground',
    className
  )
  if (href) {
    return (
      <a href={href} download={download} className={cls} {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>
        {children}
      </a>
    )
  }
  return <button ref={ref} type="button" className={cls} {...props}>{children}</button>
})

/** Full-width message band (errors in signal, confirmations in mint). */
export function Band({ tone, children }: { tone: 'signal' | 'mint'; children: React.ReactNode }) {
  return (
    <p role={tone === 'signal' ? 'alert' : 'status'} className={cn('rounded-lg px-3 py-2 text-sm text-foreground', tone === 'signal' ? 'bg-signal' : 'bg-mint')}>
      {children}
    </p>
  )
}
