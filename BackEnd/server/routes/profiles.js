import { Router } from 'express'
import { requirePermission, publicUser } from '../auth.js'
import { ROLE_PERMISSIONS } from '../permissions.js'
import User from '../models/User.js'

const router = Router()

// Teljes cím: /api/profiles

// --- Vásárlók ---

// Vásárlói adatok lekérdezése
// jog: customer_data_create
// futtathatja: vendég, admin
router.get('/customers', requirePermission('customer_data_create'), async (req, res) => {
  console.log('Router got request to get customer data')
  res.json({ message: 'Dummy adat: itt a vásárlói adatok jelennek meg.' })
})

// Vásárlói adatok rögzítése (feltöltés)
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
