/// <reference path="../pb_data/types.d.ts" />
// Tools the association turns on or off (modules), member roles (only admins switch tools), the
// dashboard widgets each member hides, and a first, minimal inventory tool.

const NO_ROLE = '@request.body.role:isset = false'
const AUTH = '@request.auth.id != ""'
const idField = (id) => ({
  autogeneratePattern: '[a-z0-9]{15}', hidden: false, id, max: 15, min: 15, name: 'id',
  pattern: '^[a-z0-9]+$', presentable: false, primaryKey: true, required: true, system: true, type: 'text',
})
const dates = (prefix) => [
  { hidden: false, id: `autodate${prefix}1`, name: 'created', onCreate: true, onUpdate: false, presentable: false, system: false, type: 'autodate' },
  { hidden: false, id: `autodate${prefix}2`, name: 'updated', onCreate: true, onUpdate: true, presentable: false, system: false, type: 'autodate' },
]

migrate((app) => {
  // 1. Members: a role, and the widgets each one hides on the dashboard.
  const users = app.findCollectionByNameOrId('users')
  users.fields.add(new Field({ id: 'select_role01', name: 'role', type: 'select', maxSelect: 1, values: ['admin', 'member'], required: false, system: false, hidden: false, presentable: false }))
  users.fields.add(new Field({ id: 'json_hiddenwidgets01', name: 'hidden_widgets', type: 'json', maxSize: 2000, required: false, system: false, hidden: false, presentable: false }))
  // Nobody sets a role through the standard API: the server does (the first account is admin,
  // see pb_hooks/members.pb.js) and admins change it through /api/aboard/members/{id}/role.
  // Rules come from Go as string pointers: turn them into plain text before testing for "empty".
  const withNoRole = (rule) => {
    if (rule === null || rule === undefined) return null
    const text = `${rule}`.trim()
    return text ? `(${text}) && ${NO_ROLE}` : NO_ROLE
  }
  users.createRule = withNoRole(users.createRule)
  users.updateRule = withNoRole(users.updateRule)
  app.save(users)

  // Existing members: the oldest account becomes admin; the old widget switches carry over.
  app.findRecordsByFilter('users', "id != ''", 'created', 0, 0).forEach((member, i) => {
    member.set('role', i === 0 ? 'admin' : 'member')
    const hidden = []
    if (member.getBool('hide_weather')) hidden.push('weather')
    if (member.getBool('hide_speed')) hidden.push('connection')
    member.set('hidden_widgets', hidden)
    app.saveNoValidate(member)
  })

  // 2. Modules: one record per tool, switched by admins only. Records are created here, never by
  // the app, and their key cannot change.
  const modules = new Collection({
    type: 'base',
    name: 'modules',
    listRule: AUTH,
    viewRule: AUTH,
    createRule: null,
    updateRule: '@request.auth.role = "admin" && @request.body.key:isset = false',
    deleteRule: null,
    fields: [
      idField('text_modules_id'),
      { id: 'text_modules_key', name: 'key', type: 'text', required: true, max: 50, min: 0, pattern: '', autogeneratePattern: '', hidden: false, presentable: false, primaryKey: false, system: false },
      { id: 'bool_modules_enabled', name: 'enabled', type: 'bool', required: false, hidden: false, presentable: false, system: false },
      ...dates('modules'),
    ],
    indexes: ['CREATE UNIQUE INDEX `idx_modules_key` ON `modules` (`key`)'],
  })
  app.save(modules)
  // Inventory starts off: an admin adds it from the Modules page.
  ;[['documents', true], ['treasury', true], ['plans', true], ['inventory', false]].forEach(([key, enabled]) => {
    const record = new Record(modules)
    record.set('key', key)
    record.set('enabled', enabled)
    app.save(record)
  })

  // 3. Inventory: a name and a quantity, open to every member.
  const inventory = new Collection({
    type: 'base',
    name: 'inventory',
    listRule: AUTH,
    viewRule: AUTH,
    createRule: AUTH,
    updateRule: AUTH,
    deleteRule: AUTH,
    fields: [
      idField('text_inventory_id'),
      { id: 'text_inventory_name', name: 'name', type: 'text', required: true, max: 200, min: 0, pattern: '', autogeneratePattern: '', hidden: false, presentable: false, primaryKey: false, system: false },
      { id: 'number_inventory_qty', name: 'quantity', type: 'number', required: false, min: 0, max: null, onlyInt: true, hidden: false, presentable: false, system: false },
      ...dates('inventory'),
    ],
    indexes: [],
  })
  return app.save(inventory)
}, (app) => {
  app.delete(app.findCollectionByNameOrId('inventory'))
  app.delete(app.findCollectionByNameOrId('modules'))

  const users = app.findCollectionByNameOrId('users')
  const withoutNoRole = (rule) => {
    if (rule === null || rule === undefined) return null
    const text = `${rule}`.trim()
    if (text === NO_ROLE) return ''
    const suffix = ` && ${NO_ROLE}`
    return text.endsWith(suffix) ? text.slice(1, -suffix.length - 1) : text
  }
  users.createRule = withoutNoRole(users.createRule)
  users.updateRule = withoutNoRole(users.updateRule)
  users.fields.removeById('select_role01')
  users.fields.removeById('json_hiddenwidgets01')
  return app.save(users)
})
