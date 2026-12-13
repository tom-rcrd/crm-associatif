import { useEffect, useMemo, useState } from 'react'
import { toast } from 'sonner'
import { Plus } from 'lucide-react'
import { PageHeader, Reveal, Section } from '@/components/editorial'
import { CardDialog } from '@/components/card-dialog'
import { BandSelect } from '@/components/band-input'
import { SearchBand } from '@/components/search-band'
import { toOptions } from '@/lib/options'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { useRegistry } from '@/hooks/useRegistry'
import {
  EMPTY_MEMBER, KINDS, OFFICES, PAPERS, floorLabel, roomLabel,
  type Kind, type MemberFields, type MemberRecord, type PaperState, type RoomRecord,
} from '@/lib/registry'
import { MemberForm } from './MemberForm'
import { roomGroups } from '@/features/rooms/room-groups'
import type { AuthUser } from '@/hooks/useAuth'

/** Dot colour of a paper's state: received or signed (or given back) green, under way orange, not started red. */
const PAPER_DOT: Record<PaperState | '', string> = {
  done: 'bg-status-ok',
  returned: 'bg-status-ok',
  sent: 'bg-status-warn',
  todo: 'bg-status-down',
  '': 'bg-[hsl(var(--foreground)/0.2)]',
}
const PAPER_SHORT: Record<string, string> = { deposit: 'Caution', rules: 'Règlement', agreement: 'Convention' }

/** Filters (view, type, room) take the colour of the "Plus de détails" bands, a shade under the white fields. */
const FILTER = 'h-9 px-4 font-normal [--rest:hsl(var(--background))]'
const FILTER_SELECT = 'sm:w-52 [--rest:hsl(var(--background))]'

/**
 * The association's register: its members (people, associations, companies), the room each
 * occupies, their role, dates, dues and papers. Members who leave are archived, not deleted.
 * A member is a record, not an account: the accounts that sign in are managed in Paramètres.
 */
export default function Members({ user, roomsOn }: { user: AuthUser; roomsOn: boolean }) {
  const { members, rooms, error, saveMember, deleteMember } = useRegistry()
  const [archived, setArchived] = useState(false)
  const [kind, setKind] = useState<Kind | ''>('')
  const [room, setRoom] = useState('')
  const [query, setQuery] = useState('')
  const [openId, setOpenId] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)
  // What is typed in the add window, shown as a row at the end of the list.
  const [draft, setDraft] = useState<MemberFields>(EMPTY_MEMBER)
  const closeAdd = () => {
    setAdding(false)
    setDraft(EMPTY_MEMBER)
  }

  useEffect(() => {
    if (error) toast.error(error)
  }, [error])

  // With the Rooms tool off, rooms are neither shown nor offered.
  const roomList = useMemo(() => (roomsOn ? rooms ?? [] : []), [roomsOn, rooms])
  const roomOf = useMemo(() => new Map(roomList.map((r) => [r.id, r])), [roomList])
  const active = members?.filter((m) => !m.archived) ?? []
  const gone = members?.filter((m) => m.archived) ?? []

  const q = query.trim().toLowerCase()
  const shown = (archived ? gone : active).filter((m) =>
    (!kind || m.kind === kind)
    && (!room || (room === 'none' ? !m.room : m.room === room))
    && (!q || [m.name, m.contact_name, m.email].some((v) => v.toLowerCase().includes(q)))
  )
  const count = shown.length
  const filtered = !!(q || kind || room)

  return (
    <div className="space-y-12">
      <PageHeader title="Membres" />

      <div className="space-y-3">
        {/* The chosen view shows its band, like the selected sidebar entry. */}
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" data-active={!archived} aria-pressed={!archived} onClick={() => { setArchived(false); setOpenId(null) }} className={FILTER}>
            Actifs <span className="text-muted-foreground">{active.length}</span>
          </Button>
          <Button variant="outline" data-active={archived} aria-pressed={archived} onClick={() => { setArchived(true); setOpenId(null) }} className={FILTER}>
            Archivés <span className="text-muted-foreground">{gone.length}</span>
          </Button>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <SearchBand label="Rechercher un membre" placeholder="Rechercher un nom, un e-mail…" value={query} onChange={setQuery} wrapperClassName="flex-1" />
          <BandSelect aria-label="Type" value={kind} onValueChange={(v) => setKind(v as Kind | '')} options={[{ value: '', label: 'Tous les types' }, ...toOptions(KINDS)]} wrapperClassName={FILTER_SELECT} />
          {roomList.length > 0 && (
            <BandSelect
              aria-label="Pièce"
              value={room}
              onValueChange={setRoom}
              options={[{ value: '', label: 'Toutes les pièces' }, { value: 'none', label: 'Sans pièce' }, ...roomGroups(roomList)]}
              wrapperClassName={FILTER_SELECT}
            />
          )}
        </div>
      </div>

      <Section title={members === null ? 'L’équipe' : `${archived ? 'Archives' : 'L’équipe'} - ${count} membre${count > 1 ? 's' : ''}`}>
        {members === null ? (
          <p className="text-sm text-muted-foreground">Chargement des membres…</p>
        ) : shown.length === 0 && !(adding && !archived) ? (
          <p className="bg-panel px-5 py-4 text-sm text-muted-foreground">
            {filtered ? 'Aucun membre ne correspond.' : archived ? 'Aucun membre archivé.' : 'Aucun membre pour l’instant.'}
          </p>
        ) : (
          <ul className="space-y-2">
            {shown.map((m) => (
              <MemberRow
                key={m.id}
                member={m}
                room={roomOf.get(m.room)}
                rooms={roomList}
                open={openId === m.id}
                onToggle={() => setOpenId((id) => (id === m.id ? null : m.id))}
                canDelete={user.isAdmin}
                onSave={async (fields) => {
                  await saveMember(fields, m.id)
                  toast.success(fields.archived === m.archived
                    ? 'Fiche enregistrée'
                    : fields.archived ? `${m.name} a été archivé` : `${m.name} est de nouveau actif`)
                  setOpenId(null)
                }}
                onDelete={async () => {
                  await deleteMember(m.id)
                  toast.success(`${m.name} a été supprimé`)
                }}
              />
            ))}
            {/* The member being added, drawn as the row it will become and following the window.
                Inert: nothing in it can be clicked or reached yet. */}
            {adding && !archived && (
                <MemberRow
                  preview
                  member={{ ...draft, id: 'draft', name: draft.name.trim() || 'Nouveau membre' } as MemberRecord}
                  room={roomOf.get(draft.room)}
                  rooms={roomList}
                  open={false}
                  onToggle={() => {}}
                  canDelete={false}
                  onSave={async () => {}}
                  onDelete={async () => {}}
                />
            )}
          </ul>
        )}

        {!archived && (
          <div className="mt-6 flex justify-end">
            <Button variant="outline" onClick={() => setAdding(true)} className="h-11 gap-2 px-5 font-normal">
              <Plus aria-hidden="true" className="h-4 w-4" />
              Ajouter un membre
            </Button>
          </div>
        )}
      </Section>

      <CardDialog open={adding} onClose={closeAdd} title="Nouveau membre" className="max-w-3xl">
        <MemberForm
          rooms={roomList}
          submitLabel="Ajouter le membre"
          onChange={setDraft}
          onCancel={closeAdd}
          onSave={async (fields) => {
            const created = await saveMember(fields)
            toast.success(`${created.name} fait partie des membres`)
            closeAdd()
          }}
        />
      </CardDialog>
    </div>
  )
}

/** One member: a summary line (role, room, dues, papers) that unfolds into the member's record. */
function MemberRow({ member: m, room, rooms, open, onToggle, canDelete, onSave, onDelete, preview = false }: {
  member: MemberRecord
  room: RoomRecord | undefined
  rooms: RoomRecord[]
  open: boolean
  onToggle: () => void
  canDelete: boolean
  onSave: (fields: MemberFields) => Promise<void>
  onDelete: () => Promise<void>
  /** The member being added: inert, nothing in it can be clicked or reached yet. */
  preview?: boolean
}) {
  const where = room ? `${roomLabel(room)}, ${floorLabel(room.floor ?? 0).toLowerCase()}` : ''
  const details = [m.kind && m.kind !== 'person' ? KINDS[m.kind] : '', m.contact_name, where].filter(Boolean)

  return (
    <li inert={preview} aria-hidden={preview || undefined} className={cn('bg-panel', preview && 'animate-in fade-in zoom-in-95 duration-300')}>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="group flex w-full flex-col gap-3 px-5 py-4 text-left focus-visible:outline-none sm:flex-row sm:items-center sm:justify-between"
      >
        <span className="flex min-w-0 flex-col gap-0.5">
          <span className="flex flex-wrap items-baseline gap-x-3">
            <span className={cn('tilt-hover truncate text-base group-hover:text-violet-ink group-focus-visible:text-violet-ink', open && 'text-violet-ink')}>{m.name}</span>
            {m.office && <span className="text-sm text-muted-foreground">{OFFICES[m.office]}</span>}
          </span>
          {details.length > 0 && <span className="truncate text-sm text-muted-foreground">{details.join(' · ')}</span>}
        </span>
        <span className="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
          {m.dues === 'due' && <span className="text-signal-ink">Cotisation à régler</span>}
          {PAPERS.map((p) => {
            const state = m[p.key]
            const label = state ? (p.states as Partial<Record<PaperState, string>>)[state] : 'Non renseigné'
            return (
              <span key={p.key} className="flex items-center gap-1.5" title={`${p.label} : ${label}`}>
                <span aria-hidden="true" className={cn('h-2 w-2 rounded-full', PAPER_DOT[state])} />
                {PAPER_SHORT[p.key]}
                <span className="sr-only"> : {label}</span>
              </span>
            )
          })}
        </span>
      </button>
      <Reveal open={open}>
        <div className="px-5 pb-6 pt-2">
          {/* Remounted on each opening, so the form shows the record as it is now and unsaved
              changes are dropped; kept while folding away. */}
            <MemberForm
              key={`${m.updated}:${open}`}
              initial={m}
              rooms={rooms}
              submitLabel="Enregistrer"
              onCancel={onToggle}
              onSave={onSave}
              canDelete={canDelete}
              onDelete={onDelete}
            />
        </div>
      </Reveal>
    </li>
  )
}
