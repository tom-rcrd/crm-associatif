import { floorLabel, roomLabel, type MemberRecord, type RoomRecord } from '@/lib/registry'
import { roomForShape, shapeForRoom, type FloorPlan as Plan, type PlanShape } from './plans'

type State = 'occupied' | 'free' | 'passage'

const LEGEND: { state: State; label: string }[] = [
  { state: 'occupied', label: 'Occupée' },
  { state: 'free', label: 'Libre' },
]

/**
 * One floor drawn as a plan: rooms coloured by whether someone occupies them. Clicking a room (or Enter on it)
 * picks it, and the page then shows only that room; the picked room is drawn in full colour. Pointing at a room lifts its
 * name and reveals who occupies it, inside the room itself.
 */
export function FloorPlan({ plan, rooms, occupantsOf, selectedId, onSelect }: {
  plan: Plan
  rooms: RoomRecord[]
  occupantsOf: (room: RoomRecord) => MemberRecord[]
  /** Id of the picked room, if any. */
  selectedId: string | null
  onSelect: (room: RoomRecord) => void
}) {
  const stateOf = (shape: PlanShape): State => {
    if (!shape.room) return 'passage'
    const room = roomForShape(rooms, shape)
    return room && occupantsOf(room).length ? 'occupied' : 'free'
  }

  // Rooms the app places on this floor that the plan does not draw.
  const unplanned = rooms.filter((r) => (r.floor ?? 0) === plan.floor && !shapeForRoom(r))

  return (
    <div className="space-y-4">
      <div className="bg-panel p-4">
        <svg viewBox={plan.viewBox} className="block h-auto w-full" role="group" aria-label={`Plan du ${floorLabel(plan.floor).toLowerCase()}`}>
          {plan.shapes.map((shape) => {
            const room = roomForShape(rooms, shape)
            // Only a room the app knows can be picked; a drawn room it does not know stays plain.
            const numbered = shape.room && /^\d/.test(shape.room)
            const [x, y] = shape.label
            const title = numbered ? `Pièce ${shape.room}` : shape.room ?? shape.alias
            const subtitle = numbered ? shape.alias : undefined
            const pick = () => room && onSelect(room)
            return (
              <g
                key={shape.key}
                data-state={stateOf(shape)}
                className="plan-shape"
                {...(room && {
                  role: 'button',
                  tabIndex: 0,
                  'aria-pressed': room.id === selectedId,
                  'aria-label': [roomLabel(room), shape.alias].filter(Boolean).join(', '),
                  onClick: pick,
                  onKeyDown: (e: React.KeyboardEvent) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      pick()
                    }
                  },
                })}
              >
                <polygon points={shape.points} />
                {subtitle ? (
                  <>
                    <text x={x} y={y - 2} textAnchor="middle" className="plan-title">{title}</text>
                    <text x={x} y={y + 14} textAnchor="middle" className="plan-sub">{subtitle}</text>
                  </>
                ) : room ? (
                  <RoomLabel x={x} y={y} title={title!} names={occupantsOf(room).map((m) => m.name)} />
                ) : (
                  <text x={x} y={y} textAnchor="middle" dominantBaseline="central" className="plan-passage">{title}</text>
                )}
              </g>
            )
          })}
          {plan.walls.map((w, i) => (
            <rect key={i} {...w} className="plan-wall" />
          ))}
          {plan.marks.map((m) => (
            <text key={m.text} x={m.x} y={m.y} textAnchor="middle" className="plan-mark">{m.text}</text>
          ))}
        </svg>
      </div>

      <ul className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted-foreground">
        {LEGEND.map((l) => (
          <li key={l.state} className="flex items-center gap-2">
            <span aria-hidden="true" data-state={l.state} className="plan-swatch h-3.5 w-3.5" />
            {l.label}
          </li>
        ))}
      </ul>

      {unplanned.length > 0 && (
        <p className="text-sm text-muted-foreground">Pas sur le plan : {unplanned.map(roomLabel).join(', ')}</p>
      )}
    </div>
  )
}

const LINE = 16
const MAX_NAMES = 3
const short = (name: string) => (name.length > 22 ? `${name.slice(0, 21)}…` : name)

/**
 * A room's name on the plan, with its occupants hidden beneath: pointed at (or focused, or picked), the name
 * rises and the occupants fade in under it, centred together in the room. Three names at most, then "+N".
 */
function RoomLabel({ x, y, title, names }: { x: number; y: number; title: string; names: string[] }) {
  const lines = names.length === 0
    ? ['Libre']
    : names.length > MAX_NAMES
      ? [...names.slice(0, MAX_NAMES - 1).map(short), `+ ${names.length - MAX_NAMES + 1} autres`]
      : names.map(short)
  // The name rises by half the block of names, so name and names sit centred together.
  const shift = -(lines.length * LINE) / 2
  return (
    <>
      <text x={x} y={y} textAnchor="middle" dominantBaseline="central" className="plan-name" style={{ '--shift': `${shift}px` } as React.CSSProperties}>
        {title}
      </text>
      <g className="plan-names" aria-hidden="true">
        {lines.map((line, i) => (
          <text
            key={i}
            x={x}
            y={y + shift + 20 + i * LINE}
            textAnchor="middle"
            dominantBaseline="central"
            className={names.length === 0 ? 'plan-free' : 'plan-person'}
          >
            {line}
          </text>
        ))}
      </g>
    </>
  )
}
