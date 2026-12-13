/// <reference path="../pb_data/types.d.ts" />
// The size of each room: length and width in metres (0 when not given). The surface is computed
// from them where it is shown, so it can never disagree with them.

const size = (id, name) => new Field({
  id, name, type: 'number', required: false,
  min: 0, max: 10000, onlyInt: false, hidden: false, presentable: false, system: false,
})

migrate((app) => {
  const rooms = app.findCollectionByNameOrId('rooms')
  rooms.fields.add(size('number_rooms_length', 'length'))
  rooms.fields.add(size('number_rooms_width', 'width'))
  app.save(rooms)
}, (app) => {
  const rooms = app.findCollectionByNameOrId('rooms')
  rooms.fields.removeById('number_rooms_length')
  rooms.fields.removeById('number_rooms_width')
  app.save(rooms)
})
