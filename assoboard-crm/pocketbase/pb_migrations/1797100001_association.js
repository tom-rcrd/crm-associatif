/// <reference path="../pb_data/types.d.ts" />
// The association this installation belongs to: its name shows as "aBoard pour <name>". One
// record, readable by anyone (the login page shows it too), changed by admins only.

const RECORD_ID = 'associationinfo'

migrate((app) => {
  const collection = new Collection({
    type: 'base',
    name: 'association',
    listRule: '',
    viewRule: '',
    createRule: null,
    updateRule: '@request.auth.role = "admin"',
    deleteRule: null,
    fields: [
      {
        autogeneratePattern: '[a-z0-9]{15}', hidden: false, id: 'text_association_id', max: 15, min: 15, name: 'id',
        pattern: '^[a-z0-9]+$', presentable: false, primaryKey: true, required: true, system: true, type: 'text',
      },
      { id: 'text_association_name', name: 'name', type: 'text', required: false, max: 100, min: 0, pattern: '', autogeneratePattern: '', hidden: false, presentable: false, primaryKey: false, system: false },
      { hidden: false, id: 'autodate_association1', name: 'created', onCreate: true, onUpdate: false, presentable: false, system: false, type: 'autodate' },
      { hidden: false, id: 'autodate_association2', name: 'updated', onCreate: true, onUpdate: true, presentable: false, system: false, type: 'autodate' },
    ],
    indexes: [],
  })
  app.save(collection)

  const record = new Record(collection)
  record.set('id', RECORD_ID)
  record.set('name', '')
  return app.save(record)
}, (app) => {
  return app.delete(app.findCollectionByNameOrId('association'))
})
