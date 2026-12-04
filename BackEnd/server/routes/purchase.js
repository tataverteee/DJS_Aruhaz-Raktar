import { Router } from 'express'
import { requirePermission } from '../auth.js'
import { itemsError } from '../validate.js'

const router = Router()

// Teljes cím: /api/purchase

// --- Beszerzés: termék rendelése a raktárba ---

// Raktárba rendelhető termékek megtekintése
// jog: product_order_to_warehouse
// futtathatja: admin
router.get('/products', requirePermission('product_order_to_warehouse'), async (req, res) => {
  console.log('Router got request to get orderable products')
  res.json({ message: 'Dummy adat: itt a raktárba rendelhető termékek listája jelenik meg.' })
})

// Termék rendelése a raktárba
// jog: product_order_to_warehouse
// futtathatja: admin
// törzs: { items: [{ productId, quantity }] }
router.post('/', requirePermission('product_order_to_warehouse'), async (req, res) => {
  console.log('Router got request to order products to warehouse', req.body)
  const { items } = req.body ?? {}
  const hiba = itemsError(items)
  if (hiba) return res.status(400).json({ error: hiba })
  res.status(201).json({
    message: 'Dummy adat: itt a termék raktárba rendelése történik.',
    order: { items, createdBy: req.user.username },
  })
})

// --- Vásárlói megrendelések ---

// Vásárlói megrendelések megtekintése
// jog: customer_order_view
// futtathatja: vendég, raktáros, admin
// szűrő (opcionális): ?customerId=
router.get('/customerbuy', requirePermission('customer_order_view'), async (req, res) => {
  console.log('Router got request to get customer orders', req.query)
  res.json({ message: 'Dummy adat: itt a vásárlói megrendelések jelennek meg.' })
})

// Kiadásra váró megrendelések megtekintése
// jog: pending_orders_view
// futtathatja: raktáros, admin
router.get('/customerbuy/pending', requirePermission('pending_orders_view'), async (req, res) => {
  console.log('Router got request to get orders waiting for issue')
  res.json({ message: 'Dummy adat: itt a kiadásra váró megrendelések jelennek meg.' })
})

// Vásárlói megrendelés rögzítése
// jog: customer_order_create
// futtathatja: vendég, admin
// törzs: { customerId, items: [{ productId, quantity }] }
// Userstory: A felhasználó a vásárló megrendelését rögzíti.
router.post('/customerbuy', requirePermission('customer_order_create'), async (req, res) => {
  console.log('Router got request to create customer order', req.body)
  const { customerId, items } = req.body ?? {}
  if (!customerId) {
    return res.status(400).json({ error: 'Add meg a vásárlót (customerId).' })
  }
  const hiba = itemsError(items)
  if (hiba) return res.status(400).json({ error: hiba })
  res.status(201).json({
    message: 'Dummy adat: itt a vásárlói megrendelés rögzítése történik.',
    order: { customerId, items, createdBy: req.user.username },
  })
})

export default router
