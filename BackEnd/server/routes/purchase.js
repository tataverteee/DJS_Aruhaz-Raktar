import { Router } from 'express'
import { requirePermission } from '../auth.js'

const router = Router()

// Teljes cím: /api/purchase

// Termék rendelése a raktárba
// jog: product_order_to_warehouse
router.post('/', requirePermission('product_order_to_warehouse'), async (req, res) => {
  console.log('Router got request to order product to warehouse')
  res.json({ message: 'Dummy adat: itt a termék raktárba rendelésének végpontja.' })
})

export default router
