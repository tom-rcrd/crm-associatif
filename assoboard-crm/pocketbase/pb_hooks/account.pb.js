/// <reference path="../pb_data/types.d.ts" />
// A member changes their own email. PocketBase's own flow confirms the change by mail, which a
// local install without a mail server cannot send; here the current password confirms it instead.

routerAdd('POST', '/api/aboard/me/email', (e) => {
  const body = e.requestInfo().body || {}
  const email = String(body.email || '').trim().toLowerCase()
  const password = String(body.password || '')

  // Loaded again from the database: the auth record must not be modified in place.
  const member = e.app.findRecordById('users', e.auth.id)
  if (!password || !member.validatePassword(password)) {
    return e.json(400, { message: 'Mot de passe incorrect.' })
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return e.json(400, { message: 'Adresse e-mail invalide.' })
  }
  if (email === member.email()) {
    return e.json(400, { message: 'C’est déjà votre adresse.' })
  }
  try {
    e.app.findAuthRecordByEmail('users', email)
    return e.json(400, { message: 'Cette adresse est déjà utilisée par un autre compte.' })
  } catch (err) {
    // Not found: the address is free.
  }

  member.setEmail(email)
  e.app.save(member)
  return e.json(200, { email })
}, $apis.requireAuth('users'))
