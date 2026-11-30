import { Router } from 'express'

const router = Router()

// Teljes cím: /api/profiles

// --- Vásárlók ---

// Vásárlói adatok lekérdezése
// jog: customer_data_create
// futtathatja: eladó, admin
router.get('/customers', async (req, res) => {
  res.json({ message: 'Dummy adat: itt a vásárlói adatok jelennek meg.' })
})

// Vásárlói adatok rögzítése (feltöltés)
// jog: customer_data_create
// futtathatja: eladó, admin
router.post('/customers/upload', async (req, res) => {
  res.json({ message: 'Dummy adat: itt a vásárlói adatok rögzítésének végpontja.' })
})

// --- Felhasználók ---

// Új felhasználó regisztrálása
// jog: user_register
// futtathatja: admin
router.post('/users/register', async (req, res) => {
  res.json({ message: 'Dummy adat: itt az új felhasználó regisztrálásának végpontja.' })
})

export default router
