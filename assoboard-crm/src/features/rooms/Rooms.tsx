import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { Check, Pencil, Plus, X } from 'lucide-react'
import { PageHeader } from '@/components/editorial'
import { CardDialog } from '@/components/card-dialog'
import { BandInput, BandSelect } from '@/components/band-input'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { pbErrorMessage } from '@/lib/pocketbase'
import { useRegistry } from '@/hooks/useRegistry'
import { FLOORS, OFFICES, floorLabel, roomLabel, sizeLabel, type MemberRecord, type RoomRecord } from '@/lib/registry'
import { RoomSize } from './RoomSize'
import { FloorPlan } from './FloorPlan'
import { PLANS, areaLabel, shapeForRoom } from './plans'
import { cn } from '@/lib/utils'
import { CROSS, crossStyle } from '@/lib/cross'
import type { AuthUser } from '@/hooks/useAuth'


const FLOOR_OPTIONS = FLOORS.map((f) => ({ value: String(f), label: floorLabel(f) }))

/** Slight, alternating tilts, like the dashboard cards. */
const TILTS = ['-rotate-[0.4deg]', 'rotate-[0.3deg]', '-rotate-[0.2deg]', 'rotate-[0.5deg]']

/**
 * The rooms of the place, floor by floor, and who occupies each (active members only; a member occupies one room at
 * most, a room holds any number). Members are placed in a room from their record on the Members page.
 */
export default function Rooms({ user }: { user: AuthUser }) {
  const { members, rooms, error, saveRoom, deleteRoom } = useRegistry()
  const [adding, setAdding] = useState(false)
  const [name, setName] = useState('')
  const [floor, setFloor] = useState(0)
  const [size, setSize] = useState({ length: 0, width: 0 })
  const [busy, setBusy] = useState(false)
  // The floor whose plan is shown: the ground floor on arrival.
  const [planFloor, setPlanFloor] = useState(0)
  // The room picked on the plan: the list then shows it alone, until a click elsewhere.
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const list = useRef<HTMLDivElement>(null)
  // Editing mode: only then do the cards offer to modify or delete a room.
  const [editMode, setEditMode] = useState(false)

  useEffect(() => {
    if (error) toast.error(error)
  }, [error])

  const active = members?.filter((m) => !m.archived) ?? []
  const occupants = (room: RoomRecord) => active.filter((m) => m.room === room.id)
  const homeless = active.filter((m) => !m.room).length
  const close = () => {
    setAdding(false)
    setName('')
    setSize({ length: 0, width: 0 })
  }

  const plan = PLANS.find((p) => p.floor === planFloor) ?? PLANS[0]
  // The list follows the plan's floor; while a room is being added, the floor it goes to, so its card shows.
  const listFloor = adding ? floor : planFloor
  const here = (rooms ?? []).filter((r) => (r.floor ?? 0) === listFloor)

  const showFloor = (level: number) => {
    setPlanFloor(level)
    setSelectedId(null)
  }

  const selected = rooms?.find((r) => r.id === selectedId)

  // A click in the empty (not on a room of the plan, not in the list, not in a menu or window opened from it)
  // shows every room again.
  useEffect(() => {
    if (!selectedId) return
    const onDown = (e: PointerEvent) => {
      const target = e.target as Element
      if (
        target.closest?.('.plan-shape[role="button"], [data-radix-popper-content-wrapper], [role="dialog"], [data-sonner-toaster]') ||
        list.current?.contains(target)
      ) return
      setSelectedId(null)
    }
    document.addEventListener('pointerdown', onDown)
    return () => document.removeEventListener('pointerdown', onDown)
  }, [selectedId])

  const card = (room: RoomRecord, i: number) => (
    <RoomCard
      key={room.id}
      showSize={room.id === selected?.id}
      room={room}
      occupants={occupants(room)}
      tilt={TILTS[i % TILTS.length]}
      canDelete={user.isAdmin}
      editMode={editMode}
      onEdit={async (fields) => {
        await saveRoom(fields, room.id)
        toast.success('Pièce modifiée')
      }}
      onDelete={async () => {
        await deleteRoom(room.id)
        toast.success(`${roomLabel(room)} supprimée`)
      }}
    />
  )

  const add = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    try {
      const room = await saveRoom({ name: name.trim(), floor, ...size })
      toast.success(`${roomLabel(room)} ajoutée au ${floorLabel(room.floor ?? 0).toLowerCase()}`)
      showFloor(room.floor ?? 0)
      close()
    } catch (err) {
      toast.error(pbErrorMessage(err, 'Impossible d’ajouter la pièce'))
    } finally {
      setBusy(false)
    }
  }

  // Tighter under the title than other pages: 1.25rem instead of 1.75rem (the header pulls itself up by 1.25rem).
  return (
    <div className="space-y-10">
      <PageHeader
        title="Pièces"
        description={homeless > 0 ? `${homeless} membre${homeless > 1 ? 's' : ''} sans pièce` : undefined}
      />

      {rooms === null ? (
        <p className="text-sm text-muted-foreground">Chargement des pièces…</p>
      ) : (
        // The plan on the left (it stays in view while the list scrolls), the rooms of its floor on the right.
        <div className="grid items-start gap-10 lg:grid-cols-[minmax(0,30rem)_1fr]">
          {plan && (
            <section className="space-y-4 lg:sticky lg:top-8">
              <div className="flex flex-wrap items-center gap-3">
                {PLANS.length > 1 && (
                  <div className="flex flex-wrap gap-2">
                    {PLANS.map((p) => (
                      <Button
                        key={p.floor}
                        variant="outline"
                        data-active={p.floor === plan.floor}
                        aria-pressed={p.floor === plan.floor}
                        onClick={() => showFloor(p.floor)}
                        className="h-9 px-4 font-normal"
                      >
                        {floorLabel(p.floor)}
                      </Button>
                    ))}
                  </div>
                )}
              </div>
              <FloorPlan
                plan={plan}
                rooms={rooms}
                occupantsOf={occupants}
                selectedId={selected?.id ?? null}
                onSelect={(room) => setSelectedId(room.id)}
              />
            </section>
          )}

          {/* The rooms of the floor shown on the plan (or of the floor a room is being added to), or only the room
              picked on the plan; "Toutes les pièces" or a click elsewhere brings the whole floor back. */}
          <div ref={list} className="min-w-0 space-y-4">
            {/* A row level with the plan's floor buttons, so the cards start level with the plan: the way back when a
                room is picked, and adding a room. */}
            <div className="flex flex-wrap justify-end gap-2">
              {selected && (
                <Button variant="outline" onClick={() => setSelectedId(null)} className="h-9 animate-in px-4 font-normal fade-in-0 duration-200 [--rest:hsl(var(--background))]">
                  Toutes les pièces
                </Button>
              )}
              <Button variant="outline" onClick={() => { setSelectedId(null); setFloor(planFloor); setAdding(true) }} className="h-9 gap-2 px-4 font-normal">
                <Plus aria-hidden="true" className="h-4 w-4" />
                Ajouter une pièce
              </Button>
              <Button
                variant="outline"
                data-active={editMode}
                aria-pressed={editMode}
                onClick={() => setEditMode((on) => !on)}
                className="h-9 gap-2 px-4 font-normal"
              >
                {editMode ? <Check aria-hidden="true" className="h-4 w-4" /> : <Pencil aria-hidden="true" className="h-4 w-4" />}
                {editMode ? 'Terminer' : 'Modifier'}
              </Button>
            </div>
            <div key={selected?.id ?? `floor-${listFloor}`} className="grid animate-in items-start gap-4 fade-in-0 slide-in-from-left-3 duration-300 sm:grid-cols-2">
              {selected ? card(selected, 0) : here.map(card)}
              {/* The room being added, drawn as the real card it will become and following what is
                  typed in the window. Inert: nothing in it can be clicked or reached yet. */}
              {!selected && adding && (
                <div inert aria-hidden="true" className="animate-in fade-in zoom-in-95 duration-300">
                  <RoomCard
                    room={{ id: 'draft', name: name.trim() || 'Nouvelle pièce', floor, ...size } as RoomRecord}
                    occupants={[]}
                    tilt={TILTS[here.length % TILTS.length]}
                    canDelete={user.isAdmin}
                    onEdit={async () => {}}
                    onDelete={async () => {}}
                  />
                </div>
              )}
              {!selected && !adding && here.length === 0 && (
                <p className="bg-panel px-5 py-4 text-sm text-muted-foreground sm:col-span-2">Aucune pièce à cet étage.</p>
              )}
            </div>
          </div>
        </div>
      )}

      <CardDialog open={adding} onClose={close} title="Nouvelle pièce">
        <form onSubmit={add} className="space-y-5">
          <div className="grid gap-5 sm:grid-cols-[13rem_1fr]">
            <div className="space-y-2">
              <Label htmlFor="new-room-floor">Étage</Label>
              <BandSelect id="new-room-floor" value={String(floor)} onValueChange={(v) => setFloor(Number(v))} options={FLOOR_OPTIONS} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="new-room-name">Nom ou numéro</Label>
              <BandInput
                id="new-room-name"
                placeholder="7, Atelier…"
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={100}
                required
                autoFocus
              />
            </div>
          </div>
          {/* Mounted with the window, so it starts empty each time. */}
          <RoomSize idPrefix="new-room" length={size.length} width={size.width} onChange={setSize} />
          <div className="flex items-center gap-3 pt-2">
            <Button type="button" variant="outline" onClick={close} className="h-11 px-5 font-normal">
              Annuler
            </Button>
            <Button type="submit" disabled={busy || !name.trim()} className="ml-auto h-11 px-5 font-normal">
              {busy ? 'Ajout…' : 'Ajouter la pièce'}
            </Button>
          </div>
        </form>
      </CardDialog>
    </div>
  )
}

function RoomCard({ room, occupants, tilt, canDelete, editMode = false, showSize = false, onEdit, onDelete }: {
  room: RoomRecord
  occupants: MemberRecord[]
  tilt: string
  canDelete: boolean
  /** The page is in editing mode: the card offers to modify the room, and to delete it (admins). */
  editMode?: boolean
  /** Shows the room's size: only once the room is picked on the plan. */
  showSize?: boolean
  onEdit: (fields: { name: string; floor: number; length: number; width: number }) => Promise<void>
  onDelete: () => Promise<void>
}) {
  const [editingNow, setEditing] = useState(false)
  // Leaving the editing mode closes an open form.
  const editing = editingNow && editMode
  const [name, setName] = useState(room.name)
  const [floor, setFloor] = useState(room.floor ?? 0)
  const [size, setSize] = useState({ length: room.length ?? 0, width: room.width ?? 0 })
  const [busy, setBusy] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  // What the place calls it on the plan ("Cuisine"), and its size: measured here, or the plan's surface.
  const drawn = shapeForRoom(room)?.shape
  const measure = sizeLabel(room) || (drawn?.area ? areaLabel(drawn.area) : '')
  const details = [drawn?.alias, measure].filter(Boolean).join(' - ')

  const save = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    try {
      await onEdit({ name: name.trim(), floor, ...size })
      setEditing(false)
    } catch (err) {
      toast.error(pbErrorMessage(err, 'Impossible de modifier la pièce'))
    } finally {
      setBusy(false)
    }
  }

  const remove = async () => {
    setBusy(true)
    try {
      await onDelete()
    } catch (err) {
      toast.error(pbErrorMessage(err, 'Impossible de supprimer la pièce'))
      setBusy(false)
    }
  }

  return (
    <div className={cn(tilt, 'space-y-4 bg-panel p-5')}>
      {editing ? (
        <form onSubmit={save} className="flex flex-col gap-2">
          <BandInput aria-label="Nom de la pièce" value={name} onChange={(e) => setName(e.target.value)} maxLength={100} required autoFocus />
          <BandSelect aria-label="Étage" value={String(floor)} onValueChange={(v) => setFloor(Number(v))} options={FLOOR_OPTIONS} />
          <RoomSize idPrefix={`room-${room.id}`} length={size.length} width={size.width} onChange={setSize} />
          <div className="flex gap-2 pt-1">
            <Button type="submit" disabled={busy || !name.trim()} className="h-9 px-4 font-normal">Enregistrer</Button>
            <Button type="button" variant="outline" onClick={() => { setName(room.name); setFloor(room.floor ?? 0); setSize({ length: room.length ?? 0, width: room.width ?? 0 }); setEditing(false) }} className="ml-auto h-9 px-4 font-normal">Annuler</Button>
          </div>
        </form>
      ) : (
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <p className="text-3xl font-medium tracking-tight">{roomLabel(room)}</p>
            {showSize && details && <p className="animate-in fade-in-0 text-sm text-muted-foreground duration-300">{details}</p>}
          </div>
          {/* A cross facing the name; a first click asks, a second deletes. A red band shows behind it
              (and it tilts) only when pointed at, or while it asks. */}
          {canDelete && editMode && (
            <button
              type="button"
              disabled={busy}
              onClick={() => (confirmDelete ? remove() : setConfirmDelete(true))}
              onBlur={() => setConfirmDelete(false)}
              aria-label={confirmDelete ? `Confirmer la suppression de ${roomLabel(room)}` : `Supprimer ${roomLabel(room)}`}
              title={confirmDelete ? (occupants.length ? 'Cliquer encore : ses occupants n’auront plus de pièce' : 'Cliquer encore pour supprimer') : 'Supprimer la pièce'}
              data-active={confirmDelete}
              style={crossStyle(`delete-${room.id}`)}
              className={cn(CROSS, 'animate-in fade-in-0 duration-200')}
            >
              {confirmDelete && <span>Supprimer ?</span>}
              <X aria-hidden="true" className="h-4 w-4" />
            </button>
          )}
        </div>
      )}

      {/* Who occupies the room, one line each, marked by a dot in the page colour; "Libre" when nobody. */}
      <div className="space-y-2">
        {occupants.length === 0 ? (
          <p className="text-sm text-muted-foreground">Libre</p>
        ) : (
          <ul className="space-y-2">
            {occupants.map((m) => (
              <li key={m.id} className="relative flex flex-col pl-4">
                {/* Centred on the name's line (1.5rem high). */}
                <span aria-hidden="true" className="absolute left-0 top-3 h-1.5 w-1.5 -translate-y-1/2 rounded-full bg-violet" />
                <span className="truncate text-base">{m.name}</span>
                {/* Only the role in the association, when there is one; not the kind of member. */}
                {m.office && <span className="truncate text-sm text-muted-foreground">{OFFICES[m.office]}</span>}
              </li>
            ))}
          </ul>
        )}
      </div>

      {editMode && !editing && (
        <div className="flex animate-in flex-wrap gap-2 pt-1 fade-in-0 duration-200">
          <Button variant="outline" onClick={() => setEditing(true)} className="h-9 px-4 font-normal">Modifier</Button>
        </div>
      )}
    </div>
  )
}
