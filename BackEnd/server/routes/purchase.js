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

// Vásárlói megrendelés rögzítése
// jog: customer_order_create
// futtathatja: vendég, admin
// Userstory: A felhasználó a vásárló megrendelését rögzíti.
router.post('/customerbuy', requirePermission('customer_order_create'), async (req, res) => {
  console.log('Router got request to create customer order', req.body)
  const { customerId, items } = req.body ?? {}
  if (!customerId || !Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'Add meg a vásárlót (customerId) és a tételeket (items).' })
  }
  res.status(201).json({
    message: 'Dummy adat: itt a vásárlói megrendelés rögzítése történik.',
    order: { customerId, items, createdBy: req.user.username },
  })
})

export default router
