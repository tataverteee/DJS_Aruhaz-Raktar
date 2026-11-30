import { Router } from 'express'

const router = Router()

// Teljes cím: /api/purchase

// Vásárlói megrendelés rögzítése
// jog: customer_order_create
// futtathatja: eladó, admin
router.post('/customerbuy', async (req, res) => {
  res.json({ message: 'Dummy adat: itt a vásárlói megrendelés rögzítésének végpontja.' })
})

export default router
