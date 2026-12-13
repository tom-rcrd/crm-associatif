import { useRef } from 'react'
import { Search, X } from 'lucide-react'
import { BandInput } from '@/components/band-input'
import { cn } from '@/lib/utils'

/** Magnifier and cross swap in place: one turns and shrinks away as the other turns in. */
const ICON = 'absolute h-5 w-5 transition-[transform,opacity,color] duration-300 ease-out motion-reduce:transition-none'

const SIZES = {
  // The home page's main entry: tall, large text.
  lg: { input: 'h-16 pl-5 pr-14 text-xl md:text-xl', icon: 'right-3 h-10 w-10' },
  md: { input: 'h-11 pl-4 pr-11 text-base md:text-sm', icon: 'right-1.5 h-8 w-8' },
}

/**
 * A search field drawn as a white band. On hover the hint text and the magnifier turn black; once the
 * field has focus the hint fades out, ready to type. The magnifier, on the right, turns into a cross
 * while there is text: the cross (or Escape) clears the search and lets go of the focus, so the band
 * goes back to its resting look. The browser's own clear cross is hidden.
 */
export function SearchBand({ value, onChange, placeholder, label, size = 'md', shape, wrapperClassName }: {
  value: string
  onChange: (value: string) => void
  placeholder: string
  label: string
  size?: keyof typeof SIZES
  /** A fixed shape, from shapeFor(); drawn from the field's id otherwise. */
  shape?: React.CSSProperties
  wrapperClassName?: string
}) {
  const inputRef = useRef<HTMLInputElement>(null)
  const clear = () => {
    onChange('')
    inputRef.current?.blur()
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
  }
  const s = SIZES[size]

  return (
    <BandInput
      ref={inputRef}
      type="search"
      aria-label={label}
      placeholder={placeholder}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      onKeyDown={(e) => { if (e.key === 'Escape' && value) clear() }}
      wrapperClassName={cn('group [--rest:hsl(var(--panel))]', wrapperClassName)}
      shape={shape}
      className={cn(
        s.input,
        'placeholder:transition-colors group-hover:placeholder:text-foreground focus:placeholder:text-transparent group-hover:focus:placeholder:text-transparent [&::-webkit-search-cancel-button]:appearance-none'
      )}
    >
      <span className={cn('absolute top-1/2 flex -translate-y-1/2 items-center justify-center', s.icon)}>
        <Search
          aria-hidden="true"
          className={cn(ICON, 'pointer-events-none text-muted-foreground group-hover:text-foreground group-focus-within:text-foreground', value ? 'rotate-90 scale-50 opacity-0' : 'rotate-0 scale-100 opacity-100')}
        />
        <button
          type="button"
          onClick={clear}
          tabIndex={value ? 0 : -1}
          aria-hidden={!value}
          aria-label="Effacer la recherche"
          title="Effacer la recherche"
          className={cn(
            'absolute inset-0 flex items-center justify-center text-foreground focus-visible:outline focus-visible:outline-1 focus-visible:outline-foreground',
            value ? 'pointer-events-auto' : 'pointer-events-none'
          )}
        >
          <X className={cn(ICON, value ? 'rotate-0 scale-100 opacity-100' : '-rotate-90 scale-50 opacity-0')} />
        </button>
      </span>
    </BandInput>
  )
}
