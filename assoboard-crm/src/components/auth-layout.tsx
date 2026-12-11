import type { ReactNode } from 'react'
import { DotField } from './dot-field'

/**
 * Shared frame for the logged-out pages (login, password reset), with the app's dot field behind.
 * The page stays on the light background rather than the app's grey: the inputs are grey and
 * would vanish on it.
 */
export function AuthLayout({ forLine, aside, children }: {
  /** "pour Google" under the brand, when the installation has an association name. */
  forLine?: string
  aside?: ReactNode
  children: ReactNode
}) {
  return (
    <div className="relative min-h-screen bg-background">
      <DotField />
      <div className="relative z-10 mx-auto flex min-h-screen max-w-6xl flex-col px-6 py-6 md:px-10">
        <div className="grid flex-1 gap-12 py-12 md:grid-cols-[1.1fr_1fr] md:gap-16 md:py-24">
          <div>
            <p className="text-[24vw] font-medium leading-[0.8] tracking-[-0.06em] md:text-[9.5rem]">aBoard</p>
            {forLine && <p className="mt-3 text-3xl font-medium tracking-tight md:text-4xl">{forLine}</p>}
            {aside}
          </div>
          <div className="w-full max-w-md md:justify-self-end">{children}</div>
        </div>
      </div>
    </div>
  )
}
