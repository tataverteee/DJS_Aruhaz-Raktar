import { Router } from 'express'

const router = Router()

// Teljes cím: /api/profiles

// Termék rendelése a raktárba
// jog: product_order_to_warehouse
router.get('/customers', async (req, res) => {
  res.json({ message: 'Dummy adat: itt a termék raktárba rendelésének végpontja.' })
})
router.post('/customers/upload', async (req, res) => {
  res.json({ message: 'Dummy adat: itt a termék raktárba rendelésének végpontja.' })
})



export default router
