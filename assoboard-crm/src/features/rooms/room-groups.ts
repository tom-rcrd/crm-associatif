import type { SelectGroup } from '@/lib/options'
import { floorLabel, roomLabel, type RoomRecord } from '@/lib/registry'

/** The rooms as choices of a BandSelect, grouped by floor (rooms come sorted floor by floor). */
export function roomGroups(rooms: RoomRecord[]): SelectGroup[] {
  const floors = [...new Set(rooms.map((r) => r.floor ?? 0))]
  return floors.map((floor) => ({
    label: floorLabel(floor),
    options: rooms.filter((r) => (r.floor ?? 0) === floor).map((r) => ({ value: r.id, label: roomLabel(r) })),
  }))
}
