import { useState } from 'react'
import { toast } from 'sonner'
import { BandInput, BandSelect, BandTextarea } from '@/components/band-input'
import { toOptions } from '@/lib/options'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { pbErrorMessage } from '@/lib/pocketbase'
import {
  DUES, EMPTY_MEMBER, KINDS, OFFICES, PAPERS, fromDay, toDay, today,
  type MemberFields, type MemberRecord, type PaperState, type RoomRecord,
} from '@/lib/registry'
import { roomGroups } from '@/features/rooms/room-groups'

/** A field and its label, stacked. */
function Field({ id, label, children, className }: { id?: string; label: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={`space-y-2 ${className ?? ''}`}>
      <Label htmlFor={id}>{label}</Label>
      {children}
    </div>
  )
}

/** Small heading between groups of fields. */
const Group = ({ children }: { children: React.ReactNode }) => (
  <h3 className="pt-2 text-sm font-medium text-muted-foreground">{children}</h3>
)

/**
 * A member's record: who they are, where they are, their role, dates, dues and papers. Used to add a
 * member and to edit one. An existing member can also be archived (when they leave: the exit date is
 * set to today if empty) or brought back, and deleted by an admin.
 */
export function MemberForm({ initial, rooms, submitLabel, onSave, onCancel, canDelete = false, onDelete, onChange }: {
  initial?: MemberRecord
  rooms: RoomRecord[]
  submitLabel: string
  onSave: (fields: MemberFields) => Promise<void>
  onCancel: () => void
  canDelete?: boolean
  onDelete?: () => Promise<void>
  /** Told of every change, for a live preview of the member being added. */
  onChange?: (fields: MemberFields) => void
}) {
  // Dates are edited as days ("2026-12-11") and stored as PocketBase dates.
  const [form, setForm] = useState<MemberFields>(() => {
    // Only the member's own fields: the record's id, dates and collection are not sent back.
    const start = Object.fromEntries(
      Object.entries(EMPTY_MEMBER).map(([key, empty]) => [key, initial?.[key as keyof MemberFields] ?? empty])
    ) as MemberFields
    return { ...start, joined_on: toDay(start.joined_on), left_on: toDay(start.left_on) }
  })
  const [busy, setBusy] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const set = <K extends keyof MemberFields>(key: K, value: MemberFields[K]) => {
    const next = { ...form, [key]: value }
    setForm(next)
    onChange?.(next)
  }
  const id = (name: string) => `${initial?.id ?? 'new'}-${name}`
  const structure = form.kind !== 'person'

  const save = async (fields: MemberFields) => {
    setBusy(true)
    try {
      await onSave({ ...fields, name: fields.name.trim(), joined_on: fromDay(fields.joined_on), left_on: fromDay(fields.left_on) })
    } catch (err) {
      toast.error(pbErrorMessage(err, 'Impossible d’enregistrer la fiche'))
    } finally {
      setBusy(false)
    }
  }

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (form.left_on && form.joined_on && form.left_on < form.joined_on) {
      toast.error('La date de sortie est avant la date d’entrée.')
      return
    }
    save(form)
  }

  const remove = async () => {
    if (!onDelete) return
    setBusy(true)
    try {
      await onDelete()
    } catch (err) {
      toast.error(pbErrorMessage(err, 'Impossible de supprimer ce membre'))
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="max-w-3xl space-y-5">
      <Group>Identité</Group>
      <div className="grid gap-5 sm:grid-cols-[12rem_1fr]">
        <Field id={id('kind')} label="Type">
          <BandSelect id={id('kind')} value={form.kind} onValueChange={(v) => set('kind', v as MemberFields['kind'])} options={toOptions(KINDS)} />
        </Field>
        <Field id={id('name')} label={structure ? 'Nom de la structure' : 'Prénom et nom'}>
          <BandInput id={id('name')} value={form.name} onChange={(e) => set('name', e.target.value)} required maxLength={200} />
        </Field>
      </div>
      <div className="grid gap-5 sm:grid-cols-3">
        {structure && (
          <Field id={id('contact')} label="Personne référente">
            <BandInput id={id('contact')} value={form.contact_name} onChange={(e) => set('contact_name', e.target.value)} maxLength={200} />
          </Field>
        )}
        <Field id={id('email')} label="E-mail">
          <BandInput id={id('email')} type="email" value={form.email} onChange={(e) => set('email', e.target.value)} />
        </Field>
        <Field id={id('phone')} label="Téléphone">
          <BandInput id={id('phone')} type="tel" value={form.phone} onChange={(e) => set('phone', e.target.value)} maxLength={50} />
        </Field>
      </div>

      <Group>Dans l’association</Group>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field id={id('room')} label="Pièce">
          <BandSelect id={id('room')} value={form.room} onValueChange={(v) => set('room', v)} options={[{ value: '', label: 'Aucune' }, ...roomGroups(rooms)]} />
        </Field>
        <Field id={id('office')} label="Rôle">
          <BandSelect id={id('office')} value={form.office} onValueChange={(v) => set('office', v as MemberFields['office'])} options={[{ value: '', label: 'Aucun' }, ...toOptions(OFFICES)]} />
        </Field>
        <Field id={id('joined')} label="Date d’entrée">
          <BandInput id={id('joined')} type="date" value={form.joined_on} onChange={(e) => set('joined_on', e.target.value)} />
        </Field>
        <Field id={id('left')} label="Date de sortie">
          <BandInput id={id('left')} type="date" value={form.left_on} onChange={(e) => set('left_on', e.target.value)} />
        </Field>
        <Field id={id('dues')} label="Cotisation">
          <BandSelect id={id('dues')} value={form.dues} onValueChange={(v) => set('dues', v as MemberFields['dues'])} options={[{ value: '', label: 'Non renseignée' }, ...toOptions(DUES)]} />
        </Field>
        <Field id={id('amount')} label="Montant de la cotisation (€)">
          <BandInput
            id={id('amount')}
            type="number"
            min={0}
            step="0.01"
            inputMode="decimal"
            value={form.dues_amount || ''}
            onChange={(e) => set('dues_amount', Math.max(0, Number(e.target.value) || 0))}
          />
        </Field>
      </div>

      <Group>Documents</Group>
      {/* Each paper's state in one click; clicking the chosen state again clears it. */}
      <div className="space-y-3">
        {PAPERS.map((p) => (
          <div key={p.key} role="group" aria-label={p.label} className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-4">
            <span className="text-sm sm:w-52">{p.label}</span>
            <div className="flex flex-wrap gap-2">
              {(Object.entries(p.states) as [PaperState, string][]).map(([state, label]) => (
                <Button
                  key={state}
                  type="button"
                  variant="outline"
                  data-active={form[p.key] === state}
                  aria-pressed={form[p.key] === state}
                  onClick={() => set(p.key, form[p.key] === state ? '' : state)}
                  className="h-9 px-4 font-normal"
                >
                  {label}
                </Button>
              ))}
            </div>
          </div>
        ))}
      </div>

      <Field id={id('notes')} label="Notes" className="pt-2">
        <BandTextarea id={id('notes')} value={form.notes} onChange={(e) => set('notes', e.target.value)} maxLength={5000} />
      </Field>

      <div className="flex flex-wrap items-center gap-3 pt-2">
        {/* Adding (in a window): Annuler first, the action on the right. Editing: the action first. */}
        {!initial && <Button type="button" variant="outline" onClick={onCancel} className="h-11 px-5 font-normal">Annuler</Button>}
        <Button type="submit" disabled={busy || !form.name.trim()} className={`${initial ? '' : 'ml-auto '}h-11 px-5 font-normal`}>
          {busy ? 'Enregistrement…' : submitLabel}
        </Button>
        {initial && (
          // Archiving saves the record as it stands in the form, with the exit date set if empty.
          <Button
            type="button"
            variant="outline"
            disabled={busy || !form.name.trim()}
            onClick={() => save(initial.archived
              ? { ...form, archived: false, left_on: '' }
              : { ...form, archived: true, left_on: form.left_on || today() })}
            className="h-11 px-5 font-normal"
          >
            {initial.archived ? 'Réactiver' : 'Archiver'}
          </Button>
        )}
        {initial && canDelete && (
          <Button
            type="button"
            variant="outline"
            disabled={busy}
            onClick={() => (confirmDelete ? remove() : setConfirmDelete(true))}
            onBlur={() => setConfirmDelete(false)}
            className="h-11 px-5 font-normal text-signal-ink"
          >
            {confirmDelete ? 'Confirmer la suppression' : 'Supprimer'}
          </Button>
        )}
        {initial && <Button type="button" variant="outline" onClick={onCancel} className="ml-auto h-11 px-5 font-normal">Annuler</Button>}
      </div>
    </form>
  )
}
