import { Op } from 'sequelize'
import { requirePermission } from '../auth.js'
import { Ugyfel, Varos, Megye } from '../models/index.js'
import { Router } from 'express'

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
// futtathatja: Vendég, Admin
router.post('/customers/upload', requirePermission('customer_data_create'), async (req, res) => {
  const b = req.body ?? {}
  try {
    // a varosid nem az űrlapból jön: irányítószám + város alapján keressük meg
    const varos = await Varos.findOne({
      where: { irszam: String(b.irsz ?? '').trim(), varos: String(b.varos ?? '').trim() },
      include: [{ model: Megye, as: 'megye' }],
    })
    if (!varos) {
      return res.status(400).json({ error: 'Ismeretlen irányítószám/város páros' })
    }
    if (b.megye && String(b.megye).trim().toLowerCase() !== varos.megye.megye.toLowerCase()) {
      return res.status(400).json({ error: `A(z) ${varos.varos} megyéje ${varos.megye.megye}` })
    }

    const adat = {
      cegnev: b.cegnev?.trim() || null,
      nev: b.nev?.trim(),
      varosid: varos.id,
      cim: b.utca?.trim() || null,
      adoszam: b.adoszam?.trim() || null,
      email: b.email?.trim(),
      telefonszam: b.telefon?.trim(),
    }

    if (b.id) {
      const meglevo = await Ugyfel.findByPk(b.id)
      if (!meglevo) return res.status(404).json({ error: 'Nincs ilyen ügyfél' })
      await meglevo.update(adat)
      return res.json({ id: meglevo.id })
    }

    const uj = await Ugyfel.create(adat)
    res.status(201).json({ id: uj.id })
  } catch (err) {
    if (err.name === 'SequelizeValidationError') {
      return res.status(400).json({ error: err.errors.map((e) => e.message).join('; ') })
    }
    console.error(err)
    res.status(500).json({ error: 'Adatbázis hiba' })
  }
})

// --- Felhasználók ---

// Új felhasználó regisztrálása
// jog: user_register
// futtathatja: admin
router.post('/users/register', async (req, res) => {
  console.log('Router got request to register new user')
  res.json({ message: 'Dummy adat: itt az új felhasználó regisztrálásának végpontja.' })
})

export default router
