import { Op } from 'sequelize'
import { Router } from 'express'
import { requirePermission, publicUser } from '../auth.js'
import { ROLE_PERMISSIONS } from '../permissions.js'
import { HttpError } from '../errors.js'
import { idParam, queryText } from '../validate.js'
import { withTransaction } from '../transaction.js'
import { Ugyfel, Token, User } from '../models/index.js'
import { logAction } from '../services/actionlog.js'
import {
  createCustomer,
  deleteCustomer,
  lapit,
  listCustomers,
  readCustomerInput,
  ugyfelInclude,
  updateCustomer,
} from '../services/customers.js'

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

const pontszam = (r) => r.egyezes.reduce((s, k) => s + SULY[k], 0)

const router = Router()

// Teljes cím: /api/profiles

// Az :id mindig szám (a /customers/:id és a /users/:id útvonalak használják)
router.param('id', idParam)

// --- Vásárlók ---

// Vásárlók listája (a GET /api/customers használja). ?q= keresés bármelyik mezőben
export async function customerList(req, res) {
  const customers = await listCustomers(queryText(req.query.q))
  res.json({ count: customers.length, customers })
}

// Új vásárló rögzítése (a POST /api/customers is ezt használja).
// törzs: { cegnev?, nev, irsz, varos, megye?, utca?, adoszam?, email, telefon }
//   vagy: { name, email, phone, address: "1111 Budapest, Fő utca 1.", company?, taxNumber?, county? }
// Ismeretlen település esetén a megye is kell (megye/county), és a település felkerül a listára.
export async function customerCreate(req, res) {
  const input = readCustomerInput(req.body)
  const customer = await withTransaction((t) => createCustomer(input, t))
  await logAction(req, 'customer_create', `#${customer.id} ${customer.nev}`)
  res.status(201).json({ message: 'Vásárló rögzítve.', customer })
}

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
      include: ugyfelInclude,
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
// (a /customers/:id előtt kell lennie, hogy az "upload" ne azonosítónak számítson)
router.post('/customers/upload', requirePermission('customer_data_create'), customerCreate)

// Vásárló adatainak módosítása (csak a megadott mezők változnak)
// jog: customer_data_create
// futtathatja: vendég, admin
router.post('/customers/:id', requirePermission('customer_data_create'), async (req, res) => {
  const input = readCustomerInput(req.body)
  const customer = await withTransaction((t) => updateCustomer(Number(req.params.id), input, t))
  await logAction(req, 'customer_edit', `#${customer.id} ${customer.nev} (${Object.keys(input).join(', ')})`)
  res.json({ message: 'Vásárló módosítva.', customer })
})

// Vásárló törlése (csak ha nincs megrendelése)
// jog: customer_data_create
// futtathatja: vendég, admin
router.post('/customers/:id/delete', requirePermission('customer_data_create'), async (req, res) => {
  const customer = await withTransaction((t) => deleteCustomer(Number(req.params.id), t))
  await logAction(req, 'customer_delete', `#${customer.id} ${customer.nev}`)
  res.json({ message: `A(z) ${customer.nev} vásárló törölve.`, customer })
})

// --- Felhasználók ---

// Hány admin van? (az utolsó admint nem szabad törölni vagy lefokozni)
const adminSzam = (transaction) => User.count({ where: { role: 'admin' }, transaction })

// Új felhasználó regisztrálása (a jelszó sima szövegként kerül az adatbázisba).
// Külön exportálva, mert a server.js-ben lévő /api/users is ezt használja.
export async function registerUser(req, res) {
  const { username, password, role = 'guest' } = req.body ?? {}
  if (typeof username !== 'string' || typeof password !== 'string' || !username.trim() || !password) {
    return res.status(400).json({ error: 'Add meg a felhasználónevet és a jelszót.' })
  }
  if (!Object.hasOwn(ROLE_PERMISSIONS, role)) {
    return res.status(400).json({ error: `Ismeretlen szerepkör: ${role}` })
  }

  const user = await withTransaction(async (transaction) => {
    if (await User.findOne({ where: { username: username.trim() }, transaction })) {
      throw new HttpError(409, 'Ez a felhasználónév már foglalt.')
    }
    return User.create({ username: username.trim(), password, role }, { transaction })
  })
  await logAction(req, 'user_register', `#${user.userId} ${user.username} (${user.role})`)
  res.status(201).json({ user: publicUser(user) })
}

// Felhasználók adatainak megtekintése
// jog: user_view
// futtathatja: admin
router.get('/users', requirePermission('user_view'), async (req, res) => {
  const users = await User.findAll({ order: [['username', 'ASC']] })
  res.json(users.map(publicUser))
})

// jog: user_register
// futtathatja: admin
// (a /users/:id előtt kell lennie, hogy a "register" ne azonosítónak számítson)
router.post('/users/register', requirePermission('user_register'), registerUser)

// Felhasználó módosítása (felhasználónév, szerepkör és/vagy jelszó)
// jog: user_edit
// futtathatja: admin
// törzs: { username?, role?, password? }
// Jelszócsere után a felhasználó többi bejelentkezése (tokenje) érvényét veszti.
router.post('/users/:id', requirePermission('user_edit'), async (req, res) => {
  const { user, valtozas } = await withTransaction(async (transaction) => {
    const user = await User.findByPk(req.params.id, { transaction })
    if (!user) throw new HttpError(404, 'Nincs ilyen felhasználó.')

    const { username, role, password } = req.body ?? {}
    if (username === undefined && role === undefined && password === undefined) {
      throw new HttpError(400, 'Add meg a módosítandó adatot (username, role vagy password).')
    }

    const valtozas = {}

    if (username !== undefined) {
      if (typeof username !== 'string' || !username.trim()) {
        throw new HttpError(400, 'A felhasználónév nem lehet üres.')
      }
      const nev = username.trim()
      if (nev !== user.username && (await User.findOne({ where: { username: nev }, transaction }))) {
        throw new HttpError(409, 'Ez a felhasználónév már foglalt.')
      }
      valtozas.username = nev
    }

    if (role !== undefined) {
      if (!Object.hasOwn(ROLE_PERMISSIONS, role)) {
        throw new HttpError(400, `Ismeretlen szerepkör: ${role}`)
      }
      if (user.role === 'admin' && role !== 'admin' && (await adminSzam(transaction)) <= 1) {
        throw new HttpError(409, 'Az utolsó admin szerepköre nem vehető el.')
      }
      valtozas.role = role
    }

    if (password !== undefined) {
      if (typeof password !== 'string' || !password) throw new HttpError(400, 'A jelszó nem lehet üres.')
      valtozas.password = password
    }

    await user.update(valtozas, { transaction })
    if (valtozas.password !== undefined) {
      await Token.destroy({ where: { userId: user.userId, token: { [Op.ne]: req.token.token } }, transaction })
    }
    return { user, valtozas }
  })
  await logAction(req, 'user_edit', `#${user.userId} ${user.username} (${Object.keys(valtozas).join(', ')})`)
  res.json({ user: publicUser(user) })
})

// Felhasználó törlése
// jog: user_delete
// futtathatja: admin
router.post('/users/:id/delete', requirePermission('user_delete'), async (req, res) => {
  const user = await withTransaction(async (transaction) => {
    const user = await User.findByPk(req.params.id, { transaction })
    if (!user) throw new HttpError(404, 'Nincs ilyen felhasználó.')

    if (user.username === req.user.username) {
      throw new HttpError(409, 'Saját magadat nem törölheted.')
    }
    if (user.role === 'admin' && (await adminSzam(transaction)) <= 1) {
      throw new HttpError(409, 'Az utolsó admin nem törölhető.')
    }

    await user.destroy({ transaction })
    return user
  })
  await logAction(req, 'user_delete', `#${user.userId} ${user.username}`)
  res.json({ message: `A(z) ${user.username} felhasználó törölve.` })
})

export default router
