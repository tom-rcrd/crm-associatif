import { useState } from 'react'
import { BandInput, BandSelect } from '@/components/band-input'
import { Label } from '@/components/ui/label'

type Unit = 'm' | 'cm'
const UNITS = [{ value: 'm', label: 'm' }, { value: 'cm', label: 'cm' }]

/** A number as typed, comma or point: "3,5" → 3.5. Empty or wrong → 0. */
const parse = (text: string) => Math.max(0, Number(text.replace(',', '.').trim()) || 0)
const show = (metres: number, unit: Unit) =>
  metres > 0 ? String(+(unit === 'cm' ? metres * 100 : metres).toFixed(2)).replace('.', ',') : ''

/**
 * Length × width of a room, typed in metres or centimetres; the surface is worked out as you type.
 * The values go out in metres, whatever the unit chosen.
 */
export function RoomSize({ idPrefix, length, width, onChange }: {
  idPrefix: string
  length: number
  width: number
  onChange: (size: { length: number; width: number }) => void
}) {
  const [unit, setUnit] = useState<Unit>('m')
  // The text as typed, so "3," stays on screen while the decimal comes.
  const [texts, setTexts] = useState(() => ({ length: show(length, 'm'), width: show(width, 'm') }))
  const toMetres = (text: string, u: Unit) => (u === 'cm' ? parse(text) / 100 : parse(text))

  const type = (key: 'length' | 'width', text: string) => {
    const next = { ...texts, [key]: text }
    setTexts(next)
    onChange({ length: toMetres(next.length, unit), width: toMetres(next.width, unit) })
  }

  // Changing the unit keeps the size: the numbers on screen are converted.
  const switchUnit = (u: Unit) => {
    setUnit(u)
    setTexts({ length: show(length, u), width: show(width, u) })
  }

  const area = length * width

  return (
    <div className="space-y-2">
      <Label htmlFor={`${idPrefix}-length`}>Dimensions</Label>
      <div className="flex flex-wrap items-center gap-2">
        <BandInput
          id={`${idPrefix}-length`}
          aria-label={`Longueur en ${unit === 'm' ? 'mètres' : 'centimètres'}`}
          inputMode="decimal"
          placeholder="L"
          value={texts.length}
          onChange={(e) => type('length', e.target.value)}
          wrapperClassName="w-24"
        />
        <span aria-hidden="true" className="text-muted-foreground">×</span>
        <BandInput
          aria-label={`Largeur en ${unit === 'm' ? 'mètres' : 'centimètres'}`}
          inputMode="decimal"
          placeholder="l"
          value={texts.width}
          onChange={(e) => type('width', e.target.value)}
          wrapperClassName="w-24"
        />
        <BandSelect aria-label="Unité" value={unit} onValueChange={(v) => switchUnit(v as Unit)} options={UNITS} wrapperClassName="w-20" />
        <span className="whitespace-nowrap pl-2 text-sm" aria-live="polite">
          {area > 0 && <>= <span className="font-medium">{area.toLocaleString('fr-FR', { maximumFractionDigits: 2 })} m²</span></>}
        </span>
      </div>
    </div>
  )
}
