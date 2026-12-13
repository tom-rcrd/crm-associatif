import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Minus, Plus } from 'lucide-react'
import { PageHeader, Section, TextAction } from '@/components/editorial'
import { BandInput } from '@/components/band-input'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { CardDialog } from '@/components/card-dialog'
import { pb, pbErrorMessage, type InventoryRecord } from '@/lib/pocketbase'

const stepBtn = 'flex h-8 w-8 items-center justify-center bg-background text-muted-foreground transition-colors hover:text-foreground disabled:opacity-40 focus-visible:outline focus-visible:outline-1 focus-visible:outline-foreground'

/** First, minimal inventory: add an item with a quantity, adjust the quantity, remove the item. */
export default function Inventory() {
  const [items, setItems] = useState<InventoryRecord[] | null>(null)
  const [name, setName] = useState('')
  const [quantity, setQuantity] = useState('1')
  const [adding, setAdding] = useState(false)
  const [open, setOpen] = useState(false)
  const close = () => {
    setOpen(false)
    setName('')
    setQuantity('1')
  }

  useEffect(() => {
    pb.collection('inventory').getFullList<InventoryRecord>({ sort: 'name' })
      .then(setItems)
      .catch((err) => {
        setItems([])
        toast.error(pbErrorMessage(err, 'Impossible de charger l’inventaire'))
      })
  }, [])

  const add = async (e: React.FormEvent) => {
    e.preventDefault()
    const qty = Math.max(0, Math.floor(Number(quantity) || 0))
    setAdding(true)
    try {
      const item = await pb.collection('inventory').create<InventoryRecord>({ name: name.trim(), quantity: qty })
      setItems((list) => [...(list ?? []), item].sort((a, b) => a.name.localeCompare(b.name, 'fr')))
      close()
    } catch (err) {
      toast.error(pbErrorMessage(err, 'Impossible d’ajouter l’objet'))
    } finally {
      setAdding(false)
    }
  }

  const adjust = async (item: InventoryRecord, by: number) => {
    const next = Math.max(0, item.quantity + by)
    // Shown at once, put back if the server refuses.
    setItems((list) => list?.map((i) => (i.id === item.id ? { ...i, quantity: next } : i)) ?? null)
    try {
      await pb.collection('inventory').update(item.id, { quantity: next })
    } catch (err) {
      setItems((list) => list?.map((i) => (i.id === item.id ? item : i)) ?? null)
      toast.error(pbErrorMessage(err, 'Impossible de changer la quantité'))
    }
  }

  const remove = async (item: InventoryRecord) => {
    try {
      await pb.collection('inventory').delete(item.id)
      setItems((list) => list?.filter((i) => i.id !== item.id) ?? null)
      toast.success(`« ${item.name} » retiré de l’inventaire`)
    } catch (err) {
      toast.error(pbErrorMessage(err, 'Impossible de retirer l’objet'))
    }
  }

  return (
    <div className="space-y-12">
      <PageHeader title="Inventaire" description="Le matériel de l’association et ce qu’il en reste." />

      <Section title="Matériel" aside={items ? `${items.length} objet${items.length > 1 ? 's' : ''}` : undefined}>
        {items === null ? (
          <p className="text-sm text-muted-foreground">Chargement de l’inventaire…</p>
        ) : items.length === 0 && !open ? (
          <p className="text-sm text-muted-foreground">L’inventaire est vide pour l’instant.</p>
        ) : (
          <ul className="space-y-2">
            {items.map((item) => (
              <li key={item.id} className="flex items-center justify-between gap-4 bg-panel px-5 py-3">
                <span className="min-w-0 truncate text-base">{item.name}</span>
                <span className="flex shrink-0 items-center gap-5">
                  <span className="flex items-center gap-2">
                    <button type="button" onClick={() => adjust(item, -1)} disabled={item.quantity <= 0} className={stepBtn} aria-label={`Un de moins : ${item.name}`}>
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="w-8 text-center text-base font-medium tabular-nums" aria-label="Quantité">{item.quantity}</span>
                    <button type="button" onClick={() => adjust(item, 1)} className={stepBtn} aria-label={`Un de plus : ${item.name}`}>
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </span>
                  <TextAction tone="danger" onClick={() => remove(item)}>Retirer</TextAction>
                </span>
              </li>
            ))}
            {/* The object being added, drawn as the row it will become and following the window.
                Inert: nothing in it can be clicked or reached yet. */}
            {open && (
              <li inert aria-hidden="true" className="flex items-center justify-between gap-4 bg-panel px-5 py-3 animate-in fade-in zoom-in-95 duration-300">
                <span className={`min-w-0 truncate text-base${name.trim() ? '' : ' text-muted-foreground'}`}>{name.trim() || 'Nouvel objet'}</span>
                <span className="flex shrink-0 items-center gap-5">
                  <span className="flex items-center gap-2">
                    <span className={stepBtn}><Minus className="h-3.5 w-3.5" /></span>
                    <span className="w-8 text-center text-base font-medium tabular-nums">{Math.max(0, Math.floor(Number(quantity) || 0))}</span>
                    <span className={stepBtn}><Plus className="h-3.5 w-3.5" /></span>
                  </span>
                  <TextAction tone="danger" tabIndex={-1}>Retirer</TextAction>
                </span>
              </li>
            )}
          </ul>
        )}

        <div className="mt-6 flex justify-end">
          <Button variant="outline" onClick={() => setOpen(true)} className="h-11 gap-2 px-5 font-normal">
            <Plus aria-hidden="true" className="h-4 w-4" />
            Ajouter un objet
          </Button>
        </div>
      </Section>

      <CardDialog open={open} onClose={close} title="Nouvel objet">
        <form onSubmit={add} className="space-y-5">
          <div className="grid gap-5 sm:grid-cols-[1fr_8rem]">
            <div className="space-y-2">
              <Label htmlFor="new-item-name">Nom de l’objet</Label>
              <BandInput id="new-item-name" placeholder="Chaises pliantes…" value={name} onChange={(e) => setName(e.target.value)} required maxLength={200} autoFocus />
            </div>
            <div className="space-y-2">
              <Label htmlFor="new-item-qty">Quantité</Label>
              <BandInput id="new-item-qty" type="number" min={0} step={1} value={quantity} onChange={(e) => setQuantity(e.target.value)} />
            </div>
          </div>
          <div className="flex items-center gap-3 pt-2">
            <Button type="button" variant="outline" onClick={close} className="h-11 px-5 font-normal">Annuler</Button>
            <Button type="submit" disabled={adding || !name.trim()} className="ml-auto h-11 px-5 font-normal">
              {adding ? 'Ajout…' : 'Ajouter l’objet'}
            </Button>
          </div>
        </form>
      </CardDialog>
    </div>
  )
}
