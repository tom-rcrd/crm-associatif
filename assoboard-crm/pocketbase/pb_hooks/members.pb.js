/// <reference path="../pb_data/types.d.ts" />
// Member roles. Admins switch the association's tools on and off (see the `modules` collection
// rules) and name other admins. Roles are only ever set here, never through the standard API.

// The first account created becomes admin; every other one starts as a member, whatever it sent.
onRecordCreate((e) => {
  e.record.set('role', e.app.countRecords('users') === 0 ? 'admin' : 'member')
  e.next()
}, 'users')

// Members of the association, for the Settings page. Admins also get the emails.
routerAdd('GET', '/api/aboard/members', (e) => {
  const isAdmin = e.auth.getString('role') === 'admin'
  const members = e.app.findRecordsByFilter('users', "id != ''", 'first_name', 0, 0)
  return e.json(200, members.map((m) => {
    const item = {
      id: m.id,
      name: [m.getString('first_name'), m.getString('last_name')].filter(Boolean).join(' ') || m.getString('name') || 'Membre',
      role: m.getString('role') || 'member',
    }
    if (isAdmin) item.email = m.email()
    return item
  }))
}, $apis.requireAuth('users'))

// Name or remove an admin. There is always at least one admin left.
routerAdd('POST', '/api/aboard/members/{id}/role', (e) => {
  if (e.auth.getString('role') !== 'admin') {
    return e.json(403, { message: 'Seuls les admins peuvent changer les rôles.' })
  }
  const role = (e.requestInfo().body || {}).role
  if (role !== 'admin' && role !== 'member') {
    return e.json(400, { message: 'Rôle inconnu.' })
  }
  let member
  try {
    member = e.app.findRecordById('users', e.request.pathValue('id'))
  } catch (err) {
    return e.json(404, { message: 'Membre introuvable.' })
  }
  if (role === 'member' && member.getString('role') === 'admin'
      && e.app.countRecords('users', $dbx.hashExp({ role: 'admin' })) <= 1) {
    return e.json(400, { message: 'L’association doit garder au moins un admin.' })
  }
  member.set('role', role)
  e.app.saveNoValidate(member)
  return e.json(200, { id: member.id, role })
}, $apis.requireAuth('users'))

// An admin adds a member: the account is created with a password the admin chose or generated and
// hands over (a local install has no mail server to send an invitation). The address counts as
// verified, since an admin vouches for it. The role hook above makes the new account a member.
routerAdd('POST', '/api/aboard/members', (e) => {
  if (e.auth.getString('role') !== 'admin') {
    return e.json(403, { message: 'Seuls les admins peuvent ajouter des membres.' })
  }
  const body = e.requestInfo().body || {}
  const firstName = String(body.firstName || '').trim()
  const lastName = String(body.lastName || '').trim()
  const email = String(body.email || '').trim().toLowerCase()
  const password = String(body.password || '')

  if (!firstName) {
    return e.json(400, { message: 'Le prénom est obligatoire.' })
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return e.json(400, { message: 'Adresse e-mail invalide.' })
  }
  if (password.length < 12) {
    return e.json(400, { message: 'Le mot de passe doit faire au moins 12 caractères.' })
  }
  try {
    e.app.findAuthRecordByEmail('users', email)
    return e.json(400, { message: 'Cette adresse est déjà utilisée par un autre compte.' })
  } catch (err) {
    // Not found: the address is free.
  }

  const member = new Record(e.app.findCollectionByNameOrId('users'))
  member.set('first_name', firstName)
  member.set('last_name', lastName)
  member.setEmail(email)
  member.setPassword(password)
  member.setVerified(true)
  e.app.save(member)

  return e.json(200, {
    id: member.id,
    name: [firstName, lastName].filter(Boolean).join(' '),
    role: member.getString('role') || 'member',
    email,
  })
}, $apis.requireAuth('users'))
