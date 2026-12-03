import express from 'express'
import cors from 'cors' // engedi, hogy a frontend (másik port) hívhassa a backendet
import sequelize from './db.js' // adatbázis-kapcsolat
import User from './models/User.js' // felhasználó modell (users tábla, plain text jelszó)
import './models/Token.js' // token modell (tokens tábla) – a sync() miatt kell betölteni
import { ROLE_PERMISSIONS } from './permissions.js'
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
import purchaseRouter from './routes/purchase.js'
import profilesRouter from './routes/profiles.js'




const app = express()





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
app.get('/api/me', requireAuth, (req, res) => {
  res.json({ user: publicUser(req.user), expiresAt: req.token.expiresAt })
})

// Új felhasználó regisztrálása (a jelszó sima szövegként kerül az adatbázisba)
// jog: user_register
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
app.use('/api/stock', stockRouter)
app.use('/api/items', itemsRouter)
app.use('/api/purchase', purchaseRouter)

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

// Lejárt tokenek takarítása indításkor és óránként
await deleteExpiredTokens()
setInterval(() => deleteExpiredTokens().catch(console.error), 60 * 60 * 1000).unref()

// Szerver indítása a 3000-es porton
app.listen(3000, () => console.log('Backend fut: http://localhost:3000'))
