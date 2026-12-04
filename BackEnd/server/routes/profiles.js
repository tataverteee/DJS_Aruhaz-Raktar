import { Op } from 'sequelize'
import { Router } from 'express'
import { requirePermission, publicUser } from '../auth.js'
import { ROLE_PERMISSIONS } from '../permissions.js'
import { idParam } from '../validate.js'
import { Ugyfel, Varos, Megye } from '../models/index.js'
import User from '../models/User.js'

// Az űrlap mezőnevei -> az Ugyfel modell oszlopai (a városos mezők a kapcsolt táblából jönnek)
const OSZLOP = {
  cegnev: 'cegnev',
  nev: 'nev',
  utca: 'cim',
  adoszam: 'adoszam',
  email: 'email',
  telefon: 'telefonszam',
  irsz: '$varos.irszam$',
  varos: '$varos.varos$',
}
const HELY = ['irsz', 'varos'] // önmagában nem számít hasonlóságnak
const SULY = { adoszam: 5, email: 5, telefon: 4, nev: 3, cegnev: 3, utca: 1, irsz: 0, varos: 0 }

// a LIKE jokerkaraktereit nem engedjük a keresőszövegbe
const tiszta = (v) => String(v ?? '').replace(/[%_\\]/g, '').trim()

const lapit = (u) => ({
  id: u.id,
  cegnev: u.cegnev,
  nev: u.nev,
  utca: u.cim,
  adoszam: u.adoszam,
  email: u.email,
  telefon: u.telefonszam,
  irsz: u.varos.irszam,
  varos: u.varos.varos,
  megye: u.varos.megye.megye,
})

const pontszam = (r) => r.egyezes.reduce((s, k) => s + SULY[k], 0)

const router = Router()

// Teljes cím: /api/profiles

// Az :id mindig szám (csak a /users/:id útvonalak használják)
router.param('id', idParam)

// --- Vásárlók ---
// Vásárlói adatok lekérdezése: hasonló ügyfelek keresése rögzítés közben
// jog: customer_data_view
// futtathatja: Vendég, Admin
router.get('/customers', requirePermission('customer_data_view'), async (req, res) => {
  try {
    const aktiv = Object.keys(OSZLOP).filter((k) => tiszta(req.query[k]).length >= 2)
    if (!aktiv.some((k) => !HELY.includes(k))) return res.json([])

    const sorok = await Ugyfel.findAll({
      where: {
        [Op.or]: aktiv.map((k) => ({ [OSZLOP[k]]: { [Op.like]: `%${tiszta(req.query[k])}%` } })),
      },
      include: [
        {
          model: Varos,
          as: 'varos',
          required: true,
          include: [{ model: Megye, as: 'megye' }],
        },
      ],
      limit: 50,
    })

    const ki = sorok
      .map(lapit)
      .map((r) => ({
        ...r,
        egyezes: aktiv.filter((k) => String(r[k] ?? '').toLowerCase().includes(tiszta(req.query[k]).toLowerCase())),
      }))
      .filter((r) => r.egyezes.some((k) => !HELY.includes(k)))
      .sort((a, b) => pontszam(b) - pontszam(a))
      .slice(0, 20)

    res.json(ki)
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: 'Adatbázis hiba' })
  }
})

// Vásárlói adatok rögzítése (új vásárló feltöltése)
// jog: customer_data_create
// futtathatja: vendég, admin
router.post('/customers/upload', requirePermission('customer_data_create'), async (req, res) => {
  console.log('Router got request to upload customer data', req.body)
  const { name, email, phone, address } = req.body ?? {}
  if (typeof name !== 'string' || !name.trim()) {
    return res.status(400).json({ error: 'Add meg a vásárló nevét.' })
  }
  res.status(201).json({
    message: 'Dummy adat: itt a vásárlói adatok rögzítése történik.',
    customer: { name: name.trim(), email, phone, address },
  })
})

// --- Felhasználók ---

// A kliensnek visszaadott felhasználó: a publicUser() mezői + az azonosító "id" néven.
// Az id kell a módosításhoz és a törléshez (/users/:id). A modell valódi elsődleges
// kulcsát olvassa, így akkor is működik, ha az oszlop neve nem "id" (pl. user_id).
const kiUser = (u) => ({ ...publicUser(u), id: u.get(User.primaryKeyAttribute) })

// Hány admin van? (az utolsó admint nem szabad törölni vagy lefokozni)
const adminSzam = () => User.count({ where: { role: 'admin' } })

// Új felhasználó regisztrálása (a jelszó sima szövegként kerül az adatbázisba).
// Külön exportálva, mert a server.js-ben lévő /api/users is ezt használja.
export async function registerUser(req, res) {
  console.log('Router got request to register new user')
  try {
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
    res.status(201).json({ user: kiUser(user) })
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: 'Adatbázis hiba' })
  }
}

// Felhasználók adatainak megtekintése
// jog: user_view
// futtathatja: admin
router.get('/users', requirePermission('user_view'), async (req, res) => {
  console.log('Router got request to list users')
  try {
    const users = await User.findAll({ order: [['username', 'ASC']] })
    res.json(users.map(kiUser))
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: 'Adatbázis hiba' })
  }
})

// jog: user_register
// futtathatja: admin
// (a /users/:id előtt kell lennie, hogy a "register" ne azonosítónak számítson)
router.post('/users/register', requirePermission('user_register'), registerUser)

// Felhasználó módosítása (felhasználónév és/vagy szerepkör)
// jog: user_edit
// futtathatja: admin
// törzs: { username?, role? }
router.post('/users/:id', requirePermission('user_edit'), async (req, res) => {
  console.log(`Router got request to modify user with ID: ${req.params.id}`)
  try {
    const user = await User.findByPk(req.params.id)
    if (!user) return res.status(404).json({ error: 'Nincs ilyen felhasználó.' })

    const { username, role } = req.body ?? {}
    if (username === undefined && role === undefined) {
      return res.status(400).json({ error: 'Add meg a módosítandó adatot (username vagy role).' })
    }

    const valtozas = {}

    if (username !== undefined) {
      if (typeof username !== 'string' || !username.trim()) {
        return res.status(400).json({ error: 'A felhasználónév nem lehet üres.' })
      }
      const nev = username.trim()
      if (nev !== user.username && (await User.findOne({ where: { username: nev } }))) {
        return res.status(409).json({ error: 'Ez a felhasználónév már foglalt.' })
      }
      valtozas.username = nev
    }

    if (role !== undefined) {
      if (!Object.hasOwn(ROLE_PERMISSIONS, role)) {
        return res.status(400).json({ error: `Ismeretlen szerepkör: ${role}` })
      }
      if (user.role === 'admin' && role !== 'admin' && (await adminSzam()) <= 1) {
        return res.status(409).json({ error: 'Az utolsó admin szerepköre nem vehető el.' })
      }
      valtozas.role = role
    }

    await user.update(valtozas)
    res.json({ user: kiUser(user) })
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: 'Adatbázis hiba' })
  }
})

// Felhasználó törlése
// jog: user_delete
// futtathatja: admin
router.post('/users/:id/delete', requirePermission('user_delete'), async (req, res) => {
  console.log(`Router got request to delete user with ID: ${req.params.id}`)
  try {
    const user = await User.findByPk(req.params.id)
    if (!user) return res.status(404).json({ error: 'Nincs ilyen felhasználó.' })

    if (user.username === req.user.username) {
      return res.status(409).json({ error: 'Saját magadat nem törölheted.' })
    }
    if (user.role === 'admin' && (await adminSzam()) <= 1) {
      return res.status(409).json({ error: 'Az utolsó admin nem törölhető.' })
    }

    await user.destroy()
    res.json({ message: `A(z) ${user.username} felhasználó törölve.` })
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: 'Adatbázis hiba' })
  }
})

export default router
