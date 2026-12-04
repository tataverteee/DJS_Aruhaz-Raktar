import express from 'express'
import cors from 'cors' // engedi, hogy a frontend (másik port) hívhassa a backendet
import sequelize from './db.js' // adatbázis-kapcsolat
import User from './models/User.js' // felhasználó modell (users tábla, plain text jelszó)
import Token from './models/Token.js' // token modell (tokens tábla)
import { ROLE_PERMISSIONS } from './permissions.js'
import {
  createToken,
  deleteExpiredTokens,
  publicUser,
  requireAuth,
  requirePermission,
} from './auth.js'

// Témánkénti route-ok (külön fájlokban)
import activityRouter from './routes/activity.js'
import itemsRouter from './routes/items.js'
import profilesRouter from './routes/profiles.js'
import purchaseRouter from './routes/purchase.js'
import statisticsRouter from './routes/statistics.js'
import stockRouter from './routes/stock.js'




const app = express()

app.use(express.json())          // ← ez legyen elöl

app.use('/api/stock', stockRouter)
app.use('/api/items', itemsRouter)
app.use('/api/purchase', purchaseRouter)
app.use('/api/profiles', profilesRouter)
app.use('/api/statistics', statisticsRouter)
app.use('/api/activity', activityRouter)
app.use('/api/profiles', profilesRouter)

import path from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

app.use(express.static(path.join(__dirname, 'public')))




app.use(cors()) // minden origin-t engedélyez (fejlesztéshez)
app.use(express.json()) // a JSON kérés törzsét beolvassa a req.body-ba

// ---- Hitelesítés ------------------------------------------------------------

// Bejelentkezés: ha van ilyen username + password páros (sima szöveges egyezés),
// új tokent ad vissza a felhasználó adataival együtt.
// Userstory #1: A felhasználó bejelentkezhet a rendszerbe a felhasználónevével és jelszavával.
app.post('/api/login', async (req, res) => {
  const { username, password } = req.body ?? {}
  if (typeof username !== 'string' || typeof password !== 'string' || !username || !password) {
    return res.status(400).json({ error: 'Add meg a felhasználónevet és a jelszót.' })
  }

  const user = await User.findOne({ where: { username, password } })
  if (!user) return res.status(401).json({ error: 'Hibás felhasználónév vagy jelszó.' })

  const { token, expiresAt } = await createToken(user)
  res.json({ token, expiresAt, user: publicUser(user) }) // a jelszót nem küldjük vissza
})

// Kijelentkezés: a használt token törlése az adatbázisból
// Userstory #2: A felhasználó kijelentkezhet a rendszerből.
app.post('/api/logout', requireAuth, async (req, res) => {
  await req.token.destroy()
  res.json({ message: 'Sikeres kijelentkezés.' })
})

// A tokenhez tartozó felhasználó lekérdezése (pl. oldal újratöltésekor)
// Userstory #3: A felhasználó lekérdezheti a saját adatait.
app.get('/api/me', requireAuth, (req, res) => {
  res.json({ user: publicUser(req.user), expiresAt: req.token.expiresAt })
})

// Új felhasználó regisztrálása (a jelszó sima szövegként kerül az adatbázisba)
// jog: user_register
// userstory #4: Az adminisztrátor új felhasználót regisztrálhat a rendszerbe.
app.post('/api/users', requirePermission('user_register'), async (req, res) => {
  const { username, password, role = 'guest' } = req.body ?? {}
  if (typeof username !== 'string' || typeof password !== 'string' || !username.trim() || !password) {
    return res.status(400).json({ error: 'Add meg a felhasználónevet és a jelszót.' })
  }
  if (!Object.hasOwn(ROLE_PERMISSIONS, role)) {
    return res.status(400).json({ error: `Ismeretlen szerepkör: ${role}` })
  }
  if (await User.findOne({ where: { username: username.trim() } })) {
    return res.status(409).json({ error: 'Ez a felhasználónév már foglalt.' })
  }

  const user = await User.create({ username: username.trim(), password, role })
  res.status(201).json({ user: publicUser(user) })
})

// ---- Védett API-k (minden végponthoz érvényes token kell) ---------------------

// Az /api/stock, /api/items és /api/purchase alatti kéréseket a saját router kezeli
// Userstory #5: A felhasználó lekérdezheti a raktárkészletet
app.use('/api/stock', stockRouter)
// Userstory #6: A felhasználó lekérdezheti a termékeket
app.use('/api/items', itemsRouter)
// Userstory #7: A felhasználó rendelhet terméket a raktárba
app.use('/api/purchase', purchaseRouter)


// Vásárlói megrendelés rögzítése
// jog: customer_order_create
// futtathatja: vendég, admin
// Userstory #8: A felhasználó a vásárló megrendelését rögzíti.
app.post('/api/orders', requirePermission('customer_order_create'), async (req, res) => {
  console.log('Got request to create customer order', req.body)
  const { customerId, items } = req.body ?? {}
  if (!customerId || !Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'Add meg a vásárlót (customerId) és a tételeket (items).' })
  }
  res.status(201).json({
    message: 'Dummy adat: itt a vásárlói megrendelés rögzítése történik.',
    order: { customerId, items, createdBy: req.user.username },
  })
})

// Vásárlói adatok lekérdezése
// jog: customer_data_create
// futtathatja: vendég, admin
// Userstory #9: A felhasználó lekérdezi a vásárlók adatait.
app.get('/api/customers', requirePermission('customer_data_create'), async (req, res) => {
  console.log('Got request to get customer list')
  res.json({ message: 'Dummy adat: itt a vásárlók listája jelenik meg.' })
})

// Vásárlói adatok rögzítése
// jog: customer_data_create
// futtathatja: vendég, admin
// Userstory #10: A felhasználó a vásárló adatait rögzíti.
app.post('/api/customers', requirePermission('customer_data_create'), async (req, res) => {
  console.log('Got request to create customer', req.body)
  const { name, email, phone, address } = req.body ?? {}
  if (typeof name !== 'string' || !name.trim()) {
    return res.status(400).json({ error: 'Add meg a vásárló nevét.' })
  }
  res.status(201).json({
    message: 'Dummy adat: itt a vásárló adatainak rögzítése történik.',
    customer: { name: name.trim(), email, phone, address },
  })
})

// Statisztikai adatok megtekintése
// jog: statistics_manage
// futtathatja: menedzser, admin
// Userstory #11: A felhasználó statisztikai adatokat tekint meg.
app.get('/api/statistics', requirePermission('statistics_manage'), async (req, res) => {
  console.log('Got request to get statistics')
  res.json({ message: 'Dummy adat: itt a statisztikai adatok jelennek meg.' })
})

// Kimutatások listájának megtekintése
// jog: statistics_manage
// futtathatja: menedzser, admin
// Userstory #12: A felhasználó kimutatásokat tekint meg.
app.get('/api/reports', requirePermission('statistics_manage'), async (req, res) => {
  console.log('Got request to get reports')
  res.json({ message: 'Dummy adat: itt a kimutatások listája jelenik meg.' })
})

// Új kimutatás készítése
// jog: statistics_manage
// futtathatja: menedzser, admin
// Userstory #13: A felhasználó kimutatást készít.
app.post('/api/reports', requirePermission('statistics_manage'), async (req, res) => {
  console.log('Got request to create report', req.body)
  const { type, from, to } = req.body ?? {}
  if (!type) return res.status(400).json({ error: 'Add meg a kimutatás típusát (type).' })
  res.status(201).json({
    message: 'Dummy adat: itt egy új kimutatás készül.',
    report: { type, from, to, createdBy: req.user.username },
  })
})

// Hibakezelő: váratlan hiba esetén 500-as válasz
app.use((err, req, res, next) => {
  console.error(err)
  res.status(500).json({ error: 'Szerverhiba.' })
})

// ---- Indítás ---------------------------------------------------------------

// Létrehozza a táblákat, ha még nincsenek (users, tokens)
await sequelize.sync()

// Régi adatbázis frissítése: ha a users táblában még nincs "role" oszlop, hozzáadjuk
const userColumns = await sequelize.getQueryInterface().describeTable('users')
if (!userColumns.role) {
  await sequelize.query(`ALTER TABLE users ADD COLUMN role TEXT NOT NULL DEFAULT 'guest'`)
}

// Alap admin felhasználó (csak akkor jön létre, ha még nincs), és admin szerepkört kap
const [admin] = await User.findOrCreate({
  where: { username: 'admin' },
  defaults: { password: 'admin', role: 'admin' },
})
if (admin.role !== 'admin') await admin.update({ role: 'admin' })

// Fejlesztői token (pl. a FrontEnd/test.http-hez): fix érték, az admin felhasználóhoz tartozik,
// nem jár le, és minden indításkor újra létrejön (akkor is, ha a logout törölte).
// Felülírható a DEV_TOKEN környezeti változóval; éles módban (NODE_ENV=production) nincs.
const DEV_TOKEN = process.env.DEV_TOKEN ?? '69420'
if (DEV_TOKEN && process.env.NODE_ENV !== 'production') {
  await Token.upsert({ token: DEV_TOKEN, userId: admin.userId, expiresAt: new Date('2099-12-31') })
  console.log(`Fejlesztői token aktív: ${DEV_TOKEN} (admin)`)
}

// Lejárt tokenek takarítása indításkor és óránként
await deleteExpiredTokens()
setInterval(() => deleteExpiredTokens().catch(console.error), 60 * 60 * 1000).unref()

// Szerver indítása a 3000-es porton
app.listen(3000, () => console.log('Backend fut: http://localhost:3000'))
