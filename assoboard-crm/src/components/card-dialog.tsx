import * as DialogPrimitive from '@radix-ui/react-dialog'
import { X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { CROSS, crossStyle } from '@/lib/cross'

/**
 * A window drawn as a card: the panel colour, a slight tilt, its title with a cross facing it.
 * Closes with the cross, Escape or a click beside it. Long content scrolls inside the card.
 */
export function CardDialog({ open, onClose, title, className, children }: {
  open: boolean
  onClose: () => void
  title: string
  className?: string
  children: React.ReactNode
}) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={(next) => { if (!next) onClose() }}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-[hsl(var(--foreground)/0.2)] data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          className={cn(
            'fixed left-1/2 top-1/2 z-50 max-h-[calc(100vh-2rem)] w-[calc(100%-2rem)] max-w-xl -translate-x-1/2 -translate-y-1/2 -rotate-[0.6deg] overflow-y-auto bg-panel p-6 shadow-lg duration-200 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 md:p-8',
            className
          )}
        >
          <div className="mb-6 flex items-start justify-between gap-3">
            <DialogPrimitive.Title className="text-3xl font-medium tracking-tight">{title}</DialogPrimitive.Title>
            <DialogPrimitive.Close aria-label="Fermer" style={crossStyle(`close-${title}`)} className={CROSS}>
              <X aria-hidden="true" className="h-4 w-4" />
            </DialogPrimitive.Close>
          </div>
          {children}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}
