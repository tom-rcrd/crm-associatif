import * as React from 'react'
import { Input } from '@/components/ui/input'
import { useShape } from '@/lib/random-shape'
import { cn } from '@/lib/utils'

/**
 * Text box drawn as a band, like the documents search: grey at rest with irregular corners, a slight
 * tilt on hover, violet while typing (the `.shape-hover:has(input:focus)` rule in index.css).
 * `children` sit over the band, for icons placed with absolute positioning.
 */
export const BandInput = React.forwardRef<
  HTMLInputElement,
  React.ComponentProps<typeof Input> & {
    wrapperClassName?: string
    /** A fixed shape, from shapeFor(); without it the shape is drawn from the component's id. */
    shape?: React.CSSProperties
    children?: React.ReactNode
  }
>(function BandInput({ className, wrapperClassName, shape: fixedShape, children, ...props }, ref) {
  // A full-width band: a quarter of the usual tilt is enough.
  const drawn = useShape(0.25)
  const shape = fixedShape ?? drawn
  return (
    <div
      className={cn('shape-hover relative [--band-inset:0px] [--rest:hsl(var(--surface))]', wrapperClassName)}
      style={shape}
    >
      <Input
        ref={ref}
        className={cn('h-11 bg-transparent px-4 shadow-none focus-visible:ring-0', className)}
        {...props}
      />
      {children}
    </div>
  )
})
