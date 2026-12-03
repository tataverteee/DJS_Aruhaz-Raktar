import { Router } from 'express'
import { requirePermission } from '../auth.js'

const router = Router()

// Teljes cím: w

// Termék rendelése a raktárba
// jog: product_order_to_warehouse
router.get('/', requirePermission('customer_order_create'), async (req, res) => {
  console.log('Router got request to create customer order')
  res.json({ message: 'Dummy adat: itt a termék raktárba rendelésének végpontja.' })
})

export default router
