import * as React from 'react'
import * as SelectPrimitive from '@radix-ui/react-select'
import { Check, ChevronDown } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { shapeFor, useShape } from '@/lib/random-shape'
import { cn } from '@/lib/utils'
import type { SelectGroup, SelectOption } from '@/lib/options'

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

// Radix refuses '' as an item value: the empty choice ("Aucune", "Tous les types"…) travels as this.
const NONE = '__none__'

/**
 * A list to pick from, drawn like BandInput: the same band at rest, a chevron that turns while open.
 * The list opens in a light box, showing every choice in full (no scrolling unless the screen is too
 * short), and each choice shows
 * its own band and tilt when pointed at (mouse or keyboard); the chosen one carries a check.
 * Options can be grouped (rooms by floor). An option whose value is '' stands for "none".
 */
export function BandSelect({ id, value, onValueChange, options, wrapperClassName, 'aria-label': ariaLabel }: {
  id?: string
  value: string
  onValueChange: (value: string) => void
  options: (SelectOption | SelectGroup)[]
  wrapperClassName?: string
  'aria-label'?: string
}) {
  const shape = useShape(0.25)
  const key = React.useId()
  let index = 0
  const item = (o: SelectOption) => {
    // Neighbouring choices lean opposite ways, like the account menu.
    const tilt = index++ % 2 ? 'up' : 'down'
    return (
      <SelectPrimitive.Item
        key={o.value || NONE}
        value={o.value || NONE}
        style={shapeFor(`${key}-${o.value}`, 1, tilt)}
        className="shape-hover relative flex w-full cursor-pointer select-none items-center justify-between gap-4 whitespace-nowrap px-4 py-2.5 text-sm outline-none data-[disabled]:pointer-events-none data-[disabled]:opacity-50"
      >
        <SelectPrimitive.ItemText>{o.label}</SelectPrimitive.ItemText>
        <SelectPrimitive.ItemIndicator>
          <Check aria-hidden="true" className="h-4 w-4" />
        </SelectPrimitive.ItemIndicator>
      </SelectPrimitive.Item>
    )
  }

  return (
    <SelectPrimitive.Root value={value || NONE} onValueChange={(v) => onValueChange(v === NONE ? '' : v)}>
      <SelectPrimitive.Trigger
        id={id}
        aria-label={ariaLabel}
        style={shape}
        className={cn(
          'band-select shape-hover group relative flex h-11 w-full min-w-max cursor-pointer items-center justify-between gap-2 pl-4 pr-3 text-left text-base [--band-inset:0px] [--rest:hsl(var(--surface))] focus-visible:outline-none md:text-sm',
          wrapperClassName
        )}
      >
        <span className="whitespace-nowrap"><SelectPrimitive.Value /></span>
        <SelectPrimitive.Icon asChild>
          <ChevronDown aria-hidden="true" className="h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-200 group-data-[state=open]:rotate-180" />
        </SelectPrimitive.Icon>
      </SelectPrimitive.Trigger>
      <SelectPrimitive.Portal>
        <SelectPrimitive.Content
          position="popper"
          sideOffset={6}
          className="z-50 max-h-[var(--radix-select-content-available-height)] min-w-[var(--radix-select-trigger-width)] overflow-hidden bg-popover shadow-md animate-in fade-in-0 zoom-in-95"
        >
          <SelectPrimitive.Viewport className="p-2">
            {options.map((o) =>
              'options' in o ? (
                <SelectPrimitive.Group key={o.label}>
                  <SelectPrimitive.Label className="px-4 pb-1 pt-3 text-xs text-muted-foreground">{o.label}</SelectPrimitive.Label>
                  {o.options.map(item)}
                </SelectPrimitive.Group>
              ) : item(o)
            )}
          </SelectPrimitive.Viewport>
        </SelectPrimitive.Content>
      </SelectPrimitive.Portal>
    </SelectPrimitive.Root>
  )
}

/** Several lines of text, drawn like BandInput. */
export const BandTextarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement> & { wrapperClassName?: string }
>(function BandTextarea({ className, wrapperClassName, ...props }, ref) {
  // Taller than a field: an even smaller tilt.
  const shape = useShape(0.15)
  return (
    <div className={cn('shape-hover relative [--band-inset:0px] [--rest:hsl(var(--surface))]', wrapperClassName)} style={shape}>
      <textarea
        ref={ref}
        className={cn('block min-h-[6rem] w-full resize-y bg-transparent px-4 py-3 text-base placeholder:text-muted-foreground focus-visible:outline-none md:text-sm', className)}
        {...props}
      />
    </div>
  )
})
