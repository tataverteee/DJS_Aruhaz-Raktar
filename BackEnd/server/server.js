import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import express from 'express'
import cors from 'cors' // engedi, hogy a frontend (másik port) hívhassa a backendet
import sequelize from './db.js' // adatbázis-kapcsolat
import User from './models/User.js' // felhasználó modell (users tábla, plain text jelszó)
import Token from './models/Token.js' // token modell (tokens tábla)
import './models/index.js' // a többi modell és a kapcsolatok
import { HttpError } from './errors.js'
import { serialized } from './transaction.js'
import { seedDatabase } from './seed.js'
import { logAction } from './services/actionlog.js'
import {
  createToken,
  deleteExpiredTokens,
  publicUser,
  requireAuth,
  requirePermission,
} from './auth.js'

// Témánkénti route-ok (külön fájlokban)
import stockRouter from './routes/stock.js'
import itemsRouter from './routes/items.js'
import purchaseRouter, { createCustomerOrder } from './routes/purchase.js'
import profilesRouter, { customerCreate, customerList, registerUser } from './routes/profiles.js'
import statisticsRouter, { reportCreate, reportList } from './routes/statistics.js'
import activityRouter from './routes/activity.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

const app = express()

app.use(cors()) // minden origin-t engedélyez (fejlesztéshez)
app.use(express.static(path.join(__dirname, 'public'))) // pl. /api-tester.html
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
  if (!user) {
    // a sikertelen próbálkozás is a naplóba kerül (a jelszó nem)
    const letezo = await User.findOne({ where: { username } })
    await logAction(req, 'login', 'Sikertelen bejelentkezés: hibás felhasználónév vagy jelszó.', {
      status: 'HIBA',
      user: letezo ?? { username },
    })
    return res.status(401).json({ error: 'Hibás felhasználónév vagy jelszó.' })
  }

  const { token, expiresAt } = await serialized(() => createToken(user))
  await logAction(req, 'login', 'Sikeres bejelentkezés.', { user })
  res.json({ token, expiresAt, user: publicUser(user) }) // a jelszót nem küldjük vissza
})

// Kijelentkezés: a használt token törlése az adatbázisból
// Userstory #2: A felhasználó kijelentkezhet a rendszerből.
app.post('/api/logout', requireAuth, async (req, res) => {
  await serialized(() => req.token.destroy())
  await logAction(req, 'logout', 'Kijelentkezés.')
  res.json({ message: 'Sikeres kijelentkezés.' })
})

// A tokenhez tartozó felhasználó lekérdezése (pl. oldal újratöltésekor)
// Userstory #3: A felhasználó lekérdezheti a saját adatait.
app.get('/api/me', requireAuth, (req, res) => {
  res.json({ user: publicUser(req.user), expiresAt: req.token.expiresAt })
})

// Új felhasználó regisztrálása (a jelszó sima szövegként kerül az adatbázisba)
// jog: user_register
// Ugyanaz, mint a POST /api/profiles/users/register.
// userstory #4: Az adminisztrátor új felhasználót regisztrálhat a rendszerbe.
app.post('/api/users', requirePermission('user_register'), registerUser)

// ---- Védett API-k (minden végponthoz érvényes token kell) ---------------------

// Userstory #5: A felhasználó lekérdezheti a raktárkészletet
app.use('/api/stock', stockRouter)
// Userstory #6: A felhasználó lekérdezheti a termékeket
app.use('/api/items', itemsRouter)
// Userstory #7: A felhasználó rendelhet terméket a raktárba
app.use('/api/purchase', purchaseRouter)
// Vásárlók és felhasználók
app.use('/api/profiles', profilesRouter)
// Statisztikák és kimutatások
app.use('/api/statistics', statisticsRouter)
// Tevékenységi napló
app.use('/api/activity', activityRouter)

// ---- Rövidített útvonalak (ugyanazt csinálják, mint a routerekben lévő párjuk) ----

// Vásárlói megrendelés rögzítése = POST /api/purchase/customerbuy
// jog: customer_order_create
// futtathatja: vendég, admin
// Userstory #8: A felhasználó a vásárló megrendelését rögzíti.
app.post('/api/orders', requirePermission('customer_order_create'), createCustomerOrder)

// Vásárlók listája (?q= keresés)
// jog: customer_data_view
// futtathatja: vendég, admin
// Userstory #9: A felhasználó lekérdezi a vásárlók adatait.
app.get('/api/customers', requirePermission('customer_data_view'), customerList)

// Vásárlói adatok rögzítése = POST /api/profiles/customers/upload
// jog: customer_data_create
// futtathatja: vendég, admin
// Userstory #10: A felhasználó a vásárló adatait rögzíti.
app.post('/api/customers', requirePermission('customer_data_create'), customerCreate)

// Kimutatások listája = GET /api/statistics/reports
// jog: statistics_manage
// futtathatja: menedzser, admin
// Userstory #12: A felhasználó kimutatásokat tekint meg.
app.get('/api/reports', requirePermission('statistics_manage'), reportList)

// Új kimutatás készítése = POST /api/statistics/reports
// jog: statistics_manage
// futtathatja: menedzser, admin
// Userstory #13: A felhasználó kimutatást készít.
app.post('/api/reports', requirePermission('statistics_manage'), reportCreate)

// Ismeretlen API útvonal: JSON-ban válaszolunk (nem HTML-ben)
app.use('/api', (req, res) => {
  res.status(404).json({ error: `Nincs ilyen végpont: ${req.method} ${req.originalUrl.split('?')[0]}` })
})

// Hibakezelő: az ismert hibákból érthető válasz, a váratlanokból 500-as
app.use((err, req, res, next) => {
  if (res.headersSent) return next(err)
  if (err instanceof HttpError) return res.status(err.status).json({ error: err.message, ...err.extra })
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Hibás JSON a kérés törzsében.' })
  }
  if (err.type === 'entity.too.large') return res.status(413).json({ error: 'Túl nagy a kérés törzse.' })
  if (err.expose && err.status >= 400 && err.status < 500) {
    return res.status(err.status).json({ error: err.message }) // egyéb hibás kérés (body-parser)
  }
  if (err.name === 'SequelizeUniqueConstraintError') {
    return res.status(409).json({ error: 'Ilyen adat már létezik (egyedi mező ütközés).' })
  }
  if (err.name === 'SequelizeForeignKeyConstraintError') {
    return res.status(409).json({ error: 'A művelet nem végezhető el, mert más adatok hivatkoznak rá.' })
  }
  if (err.name === 'SequelizeValidationError') {
    return res.status(400).json({ error: `Érvénytelen adat: ${err.errors.map((e) => e.path).join(', ')}.` })
  }
  console.error(err)
  res.status(500).json({ error: 'Szerverhiba.' })
})

// ---- Indítás ---------------------------------------------------------------

// Ha még nincs adatbázisfájl, létrehozzuk a mintaadatokkal (npm run seed ugyanezt csinálja).
// Különben csak a hiányzó táblákat hozzuk létre.
if (!fs.existsSync(sequelize.options.storage)) {
  console.log(`Nincs adatbázis (${sequelize.options.storage}), létrehozás mintaadatokkal...`)
  await seedDatabase()
} else {
  await sequelize.sync()
}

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

// Fejlesztői token (pl. a FrontEnd/admin.http-hez): fix érték, az admin felhasználóhoz tartozik,
// nem jár le, és minden indításkor újra létrejön (akkor is, ha a logout törölte).
// Felülírható a DEV_TOKEN környezeti változóval; éles módban (NODE_ENV=production) nincs.
const DEV_TOKEN = process.env.DEV_TOKEN ?? '69420'
if (DEV_TOKEN && process.env.NODE_ENV !== 'production') {
  await Token.upsert({ token: DEV_TOKEN, userId: admin.userId, expiresAt: new Date('2099-12-31') })
  console.log(`Fejlesztői token aktív: ${DEV_TOKEN} (admin)`)
}

// Lejárt tokenek takarítása indításkor és óránként
await deleteExpiredTokens()
setInterval(() => serialized(deleteExpiredTokens).catch(console.error), 60 * 60 * 1000).unref()

// Szerver indítása (alapból a 3000-es porton; a PORT környezeti változóval állítható)
const PORT = Number(process.env.PORT) || 3000
app.listen(PORT, (err) => {
  // Express 5: indítási hiba esetén (pl. foglalt port) a hibát is ide kapjuk
  if (err) {
    console.error(`Nem sikerült elindítani a szervert a(z) ${PORT}-es porton:`, err.message)
    process.exit(1)
  }
  console.log(`Backend fut: http://localhost:${PORT}`)
})
