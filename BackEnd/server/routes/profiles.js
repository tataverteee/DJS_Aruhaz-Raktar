import { Op } from 'sequelize'
import { Router } from 'express'
import { requirePermission, publicUser } from '../auth.js'
import { ROLE_PERMISSIONS } from '../permissions.js'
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
import { requirePermission, publicUser } from '../auth.js'
import { ROLE_PERMISSIONS } from '../permissions.js'
import User from '../models/User.js'

const router = Router()

// Teljes cím: /api/profiles

// --- Vásárlók ---
// Vásárlói adatok lekérdezése: hasonló ügyfelek keresése rögzítés közben
// jog: customer_data_create
// futtathatja: Vendég, Admin
router.get('/customers', requirePermission('customer_data_create'), async (req, res) => {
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

// Vásárlói adatok rögzítése (feltöltés); ha van id a törzsben, a meglévő ügyfelet módosítja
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

// Új felhasználó regisztrálása (a jelszó sima szövegként kerül az adatbázisba).
// Külön exportálva, mert a server.js-ben lévő /api/users is ezt használja.
export async function registerUser(req, res) {
  console.log('Router got request to register new user')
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
}

// jog: user_register
// futtathatja: admin
router.post('/users/register', requirePermission('user_register'), registerUser)

export default router
