#!/usr/bin/env node
// API gyorsteszt: minden végpont × minden szerepkör, érvényesítések, felhasználó-életciklus.
// Futtatás:   node api-test.mjs                  (mind)
//             node api-test.mjs raktaros         (egy szerepkör: vendeg | raktaros | menedzser; admin = csak érvényesítések)
// Más cím:    BASE_URL=http://localhost:3000 node api-test.mjs
// Követelmény: Node 18+ (beépített fetch), a backend fut.

//const BASE = process.env.BASE_URL ?? 'http://195.199.213.243:3023'
const BASE = 'http://localhost:3000'
const PASS = 'jelszo123'

// Szerepkörök (V vendég, R raktáros, M menedzser). A menedzser jogai = adminé, ezért az admin
// külön oszlopot nem kap: csak a tesztfelhasználók létrehozására és az érvényesítésekre kell.
const ROLES = {
  vendeg:    { key: 'V', role: 'guest',     user: 'vendeg1' },
  raktaros:  { key: 'R', role: 'warehouse', user: 'raktaros1' },
  menedzser: { key: 'M', role: 'manager',   user: 'menedzser1' },
  admin:     { key: 'A', token: process.env.ADMIN_TOKEN ?? '69420' },
}

const items = [{ productId: 1, quantity: 3 }]
const report = { type: 'stock', from: '2026-11-01', to: '2026-11-30' }

// [metódus, útvonal, törzs, kik férhetnek hozzá]
const ENDPOINTS = [
  ['GET',  '/api/stock', null, 'VRM'],
  ['POST', '/api/stock/movein', { items }, 'RM'],
  ['POST', '/api/stock/moveout', { orderId: 1, items }, 'RM'],
  ['POST', '/api/stock/movement', { productId: 1, quantity: 5, fromLocation: 'A-01', toLocation: 'B-03' }, 'RM'],
  ['POST', '/api/items/1', { name: 'Csavar M6' }, 'M'],
  ['POST', '/api/items/types/1', { name: 'Kötőelemek' }, 'M'],
  ['GET',  '/api/purchase/products', null, 'M'],
  ['POST', '/api/purchase', { items }, 'M'],
  ['GET',  '/api/purchase/customerbuy', null, 'VRM'],
  ['GET',  '/api/purchase/customerbuy/pending', null, 'RM'],
  ['POST', '/api/purchase/customerbuy', { customerId: 1, items }, 'VM'],
  ['GET',  '/api/profiles/customers?nev=Kiss&email=kiss', null, 'VM'],
  ['POST', '/api/profiles/customers/upload', { name: 'Kiss Péter' }, 'VM'],
  ['GET',  '/api/profiles/users', null, 'M'],
  ['GET',  '/api/statistics', null, 'M'],
  ['GET',  '/api/statistics/reports', null, 'M'],
  ['POST', '/api/statistics/reports', report, 'M'],
  ['GET',  '/api/activity', null, 'M'],
]

// Érvényesítések és hibák (adminnal): [címke, metódus, útvonal, törzs, várt státusz]
const CHECKS = [
  ['rossz jelszó',              'POST', '/api/login', { username: 'admin', password: 'rossz' }, 401],
  ['foglalt felhasználónév',    'POST', '/api/profiles/users/register', { username: 'admin', password: 'x' }, 409],
  ['kiadás orderId nélkül',     'POST', '/api/stock/moveout', { items }, 400],
  ['mozgatás azonos hellyel',   'POST', '/api/stock/movement', { productId: 1, quantity: 5, fromLocation: 'A', toLocation: 'A' }, 400],
  ['megrendelés üres tétellel', 'POST', '/api/purchase/customerbuy', { customerId: 1, items: [] }, 400],
  ['megrendelés 0 mennyiséggel','POST', '/api/purchase/customerbuy', { customerId: 1, items: [{ productId: 1, quantity: 0 }] }, 400],
  ['kimutatás hibás dátummal',  'POST', '/api/statistics/reports', { ...report, from: '2026-13-45' }, 400],
  ['termék nem szám azonosítóval', 'POST', '/api/items/abc', {}, 400],
  ['terméktípus azonosító nélkül', 'POST', '/api/items/types', {}, 400],
]

// ---------------------------------------------------------------------------
const ok = (s) => `\x1b[32m${s}\x1b[0m`
const bad = (s) => `\x1b[31m${s}\x1b[0m`
const failures = []
const missing = new Set() // 404-et adó végpontok (valószínűleg nincs bekötve a router)
const skipped = []        // szerepkörök, amelyekkel nem sikerült bejelentkezni
const notFound = new Set()

async function call(method, path, body, token) {
  try {
    const res = await fetch(BASE + path, {
      method,
      headers: { ...(token && { Authorization: `Bearer ${token}` }), ...(body && { 'Content-Type': 'application/json' }) },
      body: body ? JSON.stringify(body) : undefined,
    })
    if (res.status === 404) notFound.add(path.split('?')[0])
    return { status: res.status, json: await res.json().catch(() => null) }
  } catch (e) {
    return { status: 0, json: { error: e.message } }
  }
}

function check(label, passed, got, want, path) {
  if (!passed) {
    if (got === 404 && path) missing.add(path.split('?')[0])
    else failures.push(`${label}: várt ${want}, kapott ${got}`)
  }
  return passed ? ok('✓') : bad('✗')
}

const args = process.argv.slice(2)
let names = args.length ? args : Object.keys(ROLES)
const unknown = names.filter((n) => !ROLES[n])
if (unknown.length) { console.error(`Ismeretlen szerepkör: ${unknown.join(', ')}`); process.exit(2) }

// Elérhető-e a szerver?
if ((await call('GET', '/api/me', null, ROLES.admin.token)).status === 0) {
  console.error(bad(`A szerver nem érhető el: ${BASE}  (BASE_URL=... node api-test.mjs)`))
  process.exit(2)
}

// Tokenek: a tesztfelhasználókat az admin hozza létre (ha már megvannak, 409 a várt), majd bejelentkezés
const adminToken = ROLES.admin.token
for (const n of names) {
  const r = ROLES[n]
  if (r.token) continue
  const user = { username: r.user, password: PASS, role: r.role }
  let reg = await call('POST', '/api/profiles/users/register', user, adminToken)
  if (reg.status === 404) reg = await call('POST', '/api/users', user, adminToken) // régi, server.js-beli végpont
  const login = await call('POST', '/api/login', { username: r.user, password: PASS })
  r.token = login.json?.token
  if (!r.token) {
    const why = reg.status === 409 ? `a(z) ${r.user} már létezik, de más jelszóval`
      : reg.status === 404 ? 'nincs regisztrációs végpont (/api/profiles router nincs bekötve)'
      : `regisztráció: ${reg.status} ${reg.json?.error ?? ''}, login: ${login.status}`.trim()
    skipped.push(`${n}: ${why}`)
  }
}

names = names.filter((n) => ROLES[n].token)

// 1) Jogosultsági mátrix
console.log(`\nJogosultsági mátrix  (${BASE})\n`)
const matrix = names.filter((n) => n !== 'admin')
console.log('Végpont'.padEnd(52) + 'nincs  ' + matrix.map((n) => ROLES[n].key).join('  '))
for (const [method, path, body, allowed] of ENDPOINTS) {
  const cells = []
  const none = await call(method, path, body)
  cells.push(check(`${method} ${path} [token nélkül]`, none.status === 401, none.status, 401, path))
  for (const n of matrix) {
    const r = ROLES[n]
    const can = allowed.includes(r.key)
    const res = await call(method, path, body, r.token)
    const pass = can ? res.status >= 200 && res.status < 300 : res.status === 403
    cells.push(check(`${method} ${path} [${n}]`, pass, res.status, can ? '2xx' : 403, path))
  }
  console.log(`${method.padEnd(5)}${path}`.padEnd(52) + `  ${cells[0]}    ` + cells.slice(1).join('  '))
}

// 2) Érvényesítések és felhasználó-életciklus (csak ha az admin is a futtatandók között van)
if (names.includes('admin')) {
  console.log('\nÉrvényesítések')
  for (const [label, method, path, body, want] of CHECKS) {
    const res = await call(method, path, body, adminToken)
    console.log(`  ${check(label, res.status === want, res.status, want, path)} ${label} (${want})`)
  }

  console.log('\nFelhasználó-életciklus')

  // Korábbi, félbemaradt futásokból ottmaradt tesztfelhasználók törlése
  const list = await call('GET', '/api/profiles/users', null, adminToken)
  for (const u of Array.isArray(list.json) ? list.json : []) {
    if (u?.id !== undefined && /^teszt_user/.test(u.username ?? '')) {
      await call('POST', `/api/profiles/users/${u.id}/delete`, null, adminToken)
    }
  }

  // Egyedi név minden futáshoz, így sosem ütközik
  const name = `teszt_user_${Date.now()}`
  const created = await call('POST', '/api/profiles/users/register', { username: name, password: PASS, role: 'guest' }, adminToken)
  console.log(`  ${check('létrehozás', created.status === 201, created.status, 201, '/api/profiles/users/register')} létrehozás (201)`)
  const id = created.json?.user?.id
  if (created.status === 201 && id === undefined) {
    failures.push(
      'életciklus: a regisztráció válaszában nincs user.id – fut már az új profiles.js? (backend újraindítva?)\n' +
      `      kapott válasz: ${JSON.stringify(created.json)}`,
    )
  } else if (id !== undefined) {
    const mod = await call('POST', `/api/profiles/users/${id}`, { username: `${name}_mod`, role: 'warehouse' }, adminToken)
    console.log(`  ${check('módosítás', mod.status === 200, mod.status, 200)} módosítás (200)`)
    const del = await call('POST', `/api/profiles/users/${id}/delete`, null, adminToken)
    console.log(`  ${check('törlés', del.status === 200, del.status, 200)} törlés (200)`)
  }
}

if (notFound.size && failures.length) {
  const prefixes = new Set([...notFound].map((p) => p.split('/').slice(0, 3).join('/')))
  console.log(bad(`\n404-et adtak, valószínűleg nincs bekötve a server.js-ben: ${[...prefixes].join(', ')}`))
  console.log('  pl.: app.use(\'/api/profiles\', profilesRouter)  /  app.use(\'/api/statistics\', statisticsRouter)')
}
if (skipped.length) {
  console.log(bad(`\nKihagyott szerepkörök (nem sikerült bejelentkezni):\n  - ${skipped.join('\n  - ')}`))
}
if (missing.size) {
  console.log(bad(`\nNem létező végpontok (404) – be vannak kötve a routerek a server.js-ben?\n  - ${[...missing].join('\n  - ')}`))
}
if (failures.length) {
  console.log(bad(`\n${failures.length} hiba:\n  - ${failures.join('\n  - ')}`))
}
const total = failures.length + missing.size + skipped.length
console.log(total ? '' : ok('\nMinden teszt sikeres.'))
process.exit(total ? 1 : 0)
