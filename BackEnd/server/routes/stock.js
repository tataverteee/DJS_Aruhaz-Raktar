import { Router } from 'express'
import { requirePermission } from '../auth.js'
import { HttpError } from '../errors.js'
import {
  LOCATION_HINT,
  MAX_QUANTITY,
  isPositiveInt,
  itemLocationsCheck,
  itemsError,
  normalizeLocation,
  queryText,
} from '../validate.js'
import { withTransaction } from '../transaction.js'
import { logAction } from '../services/actionlog.js'
import { moveGoods, receiveGoods } from '../services/inventory.js'
import { listItems } from '../services/items.js'
import { issueGoods } from '../services/orders.js'
import { typeIdFilter } from './items.js'
import { createPurchaseOrder } from './purchase.js'

const router = Router()

// Teljes cím: /api/stock

// Készlet lekérdezése (termékkészlet = raktárkészlet), raktárhelyenkénti bontással
// jog: stock_view
// futtathatja: vendég, raktáros, menedzser, admin
// szűrők (opcionális): ?q= (név, típus vagy cikkszám) &typeId= &location= (pl. A-01)
router.get('/', requirePermission('stock_view'), async (req, res) => {
  let location
  const hely = queryText(req.query.location)
  if (hely) {
    location = normalizeLocation(hely)
    if (!location) throw new HttpError(400, `A location ${LOCATION_HINT}.`)
  }
  const items = await listItems({ q: queryText(req.query.q), typeId: typeIdFilter(req), location, withLocations: true })
  res.json({
    count: items.length,
    totals: {
      units: items.reduce((s, i) => s + i.stock, 0),
      reserved: items.reduce((s, i) => s + i.reserved, 0),
      available: items.reduce((s, i) => s + i.available, 0),
      value: items.reduce((s, i) => s + i.stock * i.price, 0), // beszerzési áron
    },
    items,
  })
})

// Termék rendelése a raktárba (ugyanaz, mint a POST /api/purchase)
// jog: product_order_to_warehouse
// futtathatja: admin
// törzs: { items: [{ productId, quantity }] }
router.post('/order', requirePermission('product_order_to_warehouse'), createPurchaseOrder)

// Áru átvétel rögzítése. A beérkezett mennyiség a legrégebbi nyitott beszerzési
// rendelésekhez kerül (ha van ilyen).
// jog: goods_receipt_create
// futtathatja: raktáros, admin
// törzs: { items: [{ productId, quantity, location? }] }  (location nélkül a termék alapértelmezett helyére)
router.post('/movein', requirePermission('goods_receipt_create'), async (req, res) => {
  const { items } = req.body ?? {}
  const hiba = itemsError(items)
  if (hiba) return res.status(400).json({ error: hiba })
  const ell = itemLocationsCheck(items)
  if (ell.error) return res.status(400).json({ error: ell.error })

  const receipt = await withTransaction((t) => receiveGoods(ell.items, req.user, t))
  await logAction(
    req,
    'goods_receipt',
    receipt.items.map((i) => `#${i.productId} ${i.name}: ${i.quantity} db -> ${i.location}`).join('; '),
  )
  res.status(201).json({ message: 'Áru átvétel rögzítve.', receipt })
})

// Áru kiadás rögzítése (egy kiadásra váró megrendeléshez)
// jog: goods_issue_create
// futtathatja: raktáros, admin
// törzs: { orderId, items: [{ productId, quantity, location? }] }  (részleges kiadás is lehet)
// location nélkül először a termék alapértelmezett helyéről, aztán a többiről fogy.
router.post('/moveout', requirePermission('goods_issue_create'), async (req, res) => {
  const { orderId, items } = req.body ?? {}
  if (!isPositiveInt(orderId)) {
    return res.status(400).json({ error: 'Add meg a megrendelés azonosítóját (orderId).' })
  }
  const hiba = itemsError(items)
  if (hiba) return res.status(400).json({ error: hiba })
  const ell = itemLocationsCheck(items)
  if (ell.error) return res.status(400).json({ error: ell.error })

  const issue = await withTransaction((t) => issueGoods({ orderId, items: ell.items }, req.user, t))
  await logAction(
    req,
    'goods_issue',
    `#${orderId} megrendelés: ${issue.items.map((i) => `#${i.productId} ${i.name}: ${i.quantity} db`).join('; ')}`,
  )
  res.status(201).json({ message: 'Áru kiadás rögzítve.', issue })
})

// Raktárban lévő áru mozgatásának rögzítése
// jog: goods_movement_create
// futtathatja: raktáros, admin
// törzs: { productId, quantity, fromLocation, toLocation }
router.post('/movement', requirePermission('goods_movement_create'), async (req, res) => {
  const { productId, quantity, fromLocation, toLocation } = req.body ?? {}
  if (!isPositiveInt(productId) || !isPositiveInt(quantity)) {
    return res.status(400).json({ error: 'A productId és a quantity pozitív egész szám legyen.' })
  }
  if (quantity > MAX_QUANTITY) {
    return res.status(400).json({ error: `A quantity legfeljebb ${MAX_QUANTITY} lehet.` })
  }
  if (typeof fromLocation !== 'string' || typeof toLocation !== 'string' || !fromLocation.trim() || !toLocation.trim()) {
    return res.status(400).json({ error: 'Add meg a honnan (fromLocation) és a hová (toLocation) mezőt.' })
  }
  const honnan = normalizeLocation(fromLocation)
  const hova = normalizeLocation(toLocation)
  if (!honnan) return res.status(400).json({ error: `A honnan (fromLocation) mező hibás: ${LOCATION_HINT}.` })
  if (!hova) return res.status(400).json({ error: `A hová (toLocation) mező hibás: ${LOCATION_HINT}.` })
  if (honnan === hova) {
    return res.status(400).json({ error: 'A forrás és a cél hely nem lehet ugyanaz.' })
  }

  const movement = await withTransaction((t) =>
    moveGoods({ productId, quantity, fromLocation: honnan, toLocation: hova }, req.user, t),
  )
  await logAction(req, 'goods_movement', `#${movement.productId} ${movement.name}: ${quantity} db, ${honnan} -> ${hova}`)
  res.status(201).json({ message: 'Áru mozgatás rögzítve.', movement })
})

export default router
