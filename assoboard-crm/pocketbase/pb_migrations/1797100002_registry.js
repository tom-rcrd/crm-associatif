/// <reference path="../pb_data/types.d.ts" />
// The association's register: its members (people, associations, companies…), separate from the
// accounts that sign in to aBoard, and the rooms they occupy. A member occupies one room at most; a
// room holds any number of members. Members who leave are archived, never lost.

const AUTH = '@request.auth.id != ""'
const ADMIN = '@request.auth.role = "admin"'
const idField = (id) => ({
  autogeneratePattern: '[a-z0-9]{15}', hidden: false, id, max: 15, min: 15, name: 'id',
  pattern: '^[a-z0-9]+$', presentable: false, primaryKey: true, required: true, system: true, type: 'text',
})
const dates = (prefix) => [
  { hidden: false, id: `autodate${prefix}1`, name: 'created', onCreate: true, onUpdate: false, presentable: false, system: false, type: 'autodate' },
  { hidden: false, id: `autodate${prefix}2`, name: 'updated', onCreate: true, onUpdate: true, presentable: false, system: false, type: 'autodate' },
]
const base = { hidden: false, presentable: false, system: false }
const text = (id, name, max, required = false) => ({ ...base, id, name, type: 'text', required, max, min: 0, pattern: '', autogeneratePattern: '', primaryKey: false })
const select = (id, name, values) => ({ ...base, id, name, type: 'select', maxSelect: 1, values, required: false })
const date = (id, name) => ({ ...base, id, name, type: 'date', required: false, min: '', max: '' })

migrate((app) => {
  // 1. Rooms: a name ("7", "Atelier"…) and notes. Every signed-in member manages them; only admins delete.
  const rooms = new Collection({
    type: 'base',
    name: 'rooms',
    listRule: AUTH,
    viewRule: AUTH,
    createRule: AUTH,
    updateRule: AUTH,
    deleteRule: ADMIN,
    fields: [
      idField('text_rooms_id'),
      text('text_rooms_name', 'name', 100, true),
      text('text_rooms_notes', 'notes', 2000),
      ...dates('rooms'),
    ],
  })
  app.save(rooms)

  // 2. Members of the register.
  const members = new Collection({
    type: 'base',
    name: 'members',
    listRule: AUTH,
    viewRule: AUTH,
    createRule: AUTH,
    updateRule: AUTH,
    deleteRule: ADMIN,
    fields: [
      idField('text_members_id'),
      select('select_members_kind', 'kind', ['person', 'association', 'company', 'other']),
      text('text_members_name', 'name', 200, true),
      // For an association or a company: the person to talk to.
      text('text_members_contact', 'contact_name', 200),
      { ...base, id: 'email_members_email', name: 'email', type: 'email', required: false, exceptDomains: null, onlyDomains: null },
      text('text_members_phone', 'phone', 50),
      { ...base, id: 'relation_members_room', name: 'room', type: 'relation', required: false, collectionId: rooms.id, cascadeDelete: false, minSelect: 0, maxSelect: 1 },
      // Role within the association (bureau, board).
      select('select_members_office', 'office', ['president', 'vice_president', 'treasurer', 'vice_treasurer', 'secretary', 'vice_secretary', 'board']),
      date('date_members_joined', 'joined_on'),
      date('date_members_left', 'left_on'),
      select('select_members_dues', 'dues', ['paid', 'due', 'exempt']),
      { ...base, id: 'number_members_dues_amount', name: 'dues_amount', type: 'number', required: false, min: 0, max: null, onlyInt: false },
      // Papers each occupant gives or signs: not started, handed over / sent, received / signed, and
      // for the deposit cheque, given back when the member leaves.
      select('select_members_deposit', 'deposit', ['todo', 'sent', 'done', 'returned']),
      select('select_members_rules', 'rules', ['todo', 'sent', 'done']),
      select('select_members_agreement', 'agreement', ['todo', 'sent', 'done']),
      text('text_members_notes', 'notes', 5000),
      { ...base, id: 'bool_members_archived', name: 'archived', type: 'bool', required: false },
      ...dates('members'),
    ],
  })
  app.save(members)

  // 3. Rooms are a tool: an association without rooms leaves it off. On by default here.
  const modules = app.findCollectionByNameOrId('modules')
  const record = new Record(modules)
  record.set('key', 'rooms')
  record.set('enabled', true)
  app.save(record)
}, (app) => {
  try {
    app.delete(app.findFirstRecordByData('modules', 'key', 'rooms'))
  } catch (err) {
    // Already gone.
  }
  app.delete(app.findCollectionByNameOrId('members'))
  app.delete(app.findCollectionByNameOrId('rooms'))
})
