import type { ReactNode } from 'react'

/** Shared frame for the logged-out pages (login, password reset). */
export function AuthLayout({ aside, children }: { aside?: ReactNode; children: ReactNode }) {
  return (
    <div className="min-h-screen bg-background">
      <div className="mx-auto flex min-h-screen max-w-6xl flex-col px-6 py-6 md:px-10">
        <div className="flex items-baseline justify-between pb-3 text-sm">
          <span className="font-medium">aBoard</span>
          <span className="text-muted-foreground">Espace membres</span>
        </div>
        <div className="grid flex-1 gap-12 py-12 md:grid-cols-[1.1fr_1fr] md:gap-16 md:py-20">
          <div>
            <p className="text-[24vw] font-medium leading-[0.8] tracking-[-0.06em] md:text-[9.5rem]">aBoard</p>
            {aside}
          </div>
          <div className="w-full max-w-md md:justify-self-end">{children}</div>
        </div>
      </div>
    </div>
  )
}
