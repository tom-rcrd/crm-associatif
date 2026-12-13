/// <reference path="../pb_data/types.d.ts" />
// The floor of each room: 0 the ground floor, 1 the first floor, -1 a basement… Rooms created before
// this read as ground floor.

migrate((app) => {
  const rooms = app.findCollectionByNameOrId('rooms')
  rooms.fields.add(new Field({
    id: 'number_rooms_floor', name: 'floor', type: 'number', required: false,
    min: -5, max: 50, onlyInt: true, hidden: false, presentable: false, system: false,
  }))
  app.save(rooms)
}, (app) => {
  const rooms = app.findCollectionByNameOrId('rooms')
  rooms.fields.removeById('number_rooms_floor')
  app.save(rooms)
})
