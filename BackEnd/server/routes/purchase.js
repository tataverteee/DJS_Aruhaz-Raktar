import { Router } from 'express'
import { requirePermission } from '../auth.js'
import { HttpError } from '../errors.js'
import { idParam, itemsError, queryId, queryText } from '../validate.js'
import { withTransaction } from '../transaction.js'
import { Fizetesimod } from '../models/index.js'
import { logAction } from '../services/actionlog.js'
import { createPurchase, listPurchases, loadPurchase, orderableProducts } from '../services/purchases.js'
import { ORDER_STATUSES, createOrder, listOrders, loadOrder, pendingOrders, readOrderInput } from '../services/orders.js'

const router = Router()

// Teljes cím: /api/purchase

// Az :id mindig szám
router.param('id', idParam)

// Termék rendelése a raktárba. A POST /api/stock/order is ezt használja.
// törzs: { items: [{ productId, quantity }] }  (az egységár a termék aktuális beszerzési ára)
export async function createPurchaseOrder(req, res) {
  const { items } = req.body ?? {}
  const hiba = itemsError(items)
  if (hiba) return res.status(400).json({ error: hiba })

  const purchase = await withTransaction((t) => createPurchase(items, req.user, t))
  await logAction(
    req,
    'purchase_create',
    `#${purchase.id} beszerzési rendelés: ${purchase.items.map((i) => `#${i.productId} ${i.name}: ${i.quantity} db`).join('; ')}`,
  )
  res.status(201).json({ message: 'Beszerzési rendelés rögzítve.', purchase })
}

// Vásárlói megrendelés rögzítése. A POST /api/orders is ezt használja.
// törzs: { customerId, items: [{ productId, quantity }], paymentMethodId?, fulfillmentDate?, dueDate? }
export async function createCustomerOrder(req, res) {
  const input = readOrderInput(req.body)
  const order = await withTransaction((t) => createOrder(input, req.user, t))
  await logAction(
    req,
    'customer_order_create',
    `#${order.id} megrendelés, vásárló: #${order.customerId} ${order.customer?.nev ?? ''}, végösszeg: ${order.total} Ft`,
  )
  res.status(201).json({ message: 'Megrendelés rögzítve.', order })
}

// --- Beszerzés: termék rendelése a raktárba ---

// Beszerzési rendelések (a legújabb elöl), tételenként a már beérkezett mennyiséggel
// jog: product_order_to_warehouse
// futtathatja: admin
router.get('/', requirePermission('product_order_to_warehouse'), async (req, res) => {
  const purchases = await listPurchases()
  res.json({ count: purchases.length, purchases })
})

// Raktárba rendelhető termékek megtekintése (készlet, foglalt, szabad és már megrendelt mennyiség)
// jog: product_order_to_warehouse
// futtathatja: admin
router.get('/products', requirePermission('product_order_to_warehouse'), async (req, res) => {
  const products = await orderableProducts()
  res.json({ count: products.length, products })
})

// Termék rendelése a raktárba
// jog: product_order_to_warehouse
// futtathatja: admin
// törzs: { items: [{ productId, quantity }] }
router.post('/', requirePermission('product_order_to_warehouse'), createPurchaseOrder)

// --- Vásárlói megrendelések ---

// Fizetési módok (a megrendelés rögzítéséhez)
// jog: customer_order_create
// futtathatja: vendég, admin
router.get('/paymentmethods', requirePermission('customer_order_create'), async (req, res) => {
  const rows = await Fizetesimod.findAll({ order: [['id', 'ASC']] })
  res.json({ paymentMethods: rows.map((r) => ({ id: r.id, name: r.megnev })) })
})

// Vásárlói megrendelések megtekintése (a legújabb elöl)
// jog: customer_order_view
// futtathatja: vendég, raktáros, admin
// szűrők (opcionális): ?customerId= &status=nyitott|reszben_kiadva|kiadva
router.get('/customerbuy', requirePermission('customer_order_view'), async (req, res) => {
  const customerId = queryId(req.query.customerId)
  if (Number.isNaN(customerId)) throw new HttpError(400, 'A customerId pozitív egész szám legyen.')
  const status = queryText(req.query.status)
  if (status && !ORDER_STATUSES.includes(status)) {
    throw new HttpError(400, `Ismeretlen állapot (status): ${status}. Lehetséges: ${ORDER_STATUSES.join(', ')}.`)
  }
  const orders = await listOrders({ customerId, status: status || undefined })
  res.json({ count: orders.length, orders })
})

// Kiadásra váró megrendelések megtekintése (a legrégebbi elöl)
// jog: pending_orders_view
// futtathatja: raktáros, admin
// (a /customerbuy/:id előtt kell lennie, hogy a "pending" ne azonosítónak számítson)
router.get('/customerbuy/pending', requirePermission('pending_orders_view'), async (req, res) => {
  const orders = await pendingOrders()
  res.json({ count: orders.length, orders })
})

// Egy vásárlói megrendelés
// jog: customer_order_view
// futtathatja: vendég, raktáros, admin
router.get('/customerbuy/:id', requirePermission('customer_order_view'), async (req, res) => {
  const order = await loadOrder(Number(req.params.id))
  if (!order) throw new HttpError(404, 'Nincs ilyen megrendelés.')
  res.json({ order })
})

// Vásárlói megrendelés rögzítése (csak a szabad készlet erejéig)
// jog: customer_order_create
// futtathatja: vendég, admin
// törzs: { customerId, items: [{ productId, quantity }], paymentMethodId?, fulfillmentDate?, dueDate? }
// Userstory: A felhasználó a vásárló megrendelését rögzíti.
router.post('/customerbuy', requirePermission('customer_order_create'), createCustomerOrder)

// Egy beszerzési rendelés
// jog: product_order_to_warehouse
// futtathatja: admin
// (a többi GET útvonal után kell lennie)
router.get('/:id', requirePermission('product_order_to_warehouse'), async (req, res) => {
  const purchase = await loadPurchase(Number(req.params.id))
  if (!purchase) throw new HttpError(404, 'Nincs ilyen beszerzési rendelés.')
  res.json({ purchase })
})

export default router
