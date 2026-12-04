import { Router } from 'express'
import { requirePermission } from '../auth.js'
import { isPositiveInt, itemsError } from '../validate.js'

const router = Router()

// Teljes cím: /api/stock

// Készlet lekérdezése (termékkészlet = raktárkészlet)
// jog: stock_view
// futtathatja: vendég, raktáros, menedzser, admin
router.get('/', requirePermission('stock_view'), async (req, res) => {
  console.log('Router got request to get stock')
  res.json({ message: 'Dummy adat: itt a készlet jelenik meg.' })
})

// Áru átvétel rögzítése
// jog: goods_receipt_create
// törzs: { items: [{ productId, quantity }] }
router.post('/movein', requirePermission('goods_receipt_create'), async (req, res) => {
  console.log('Router got request to record goods receipt', req.body)
  const { items } = req.body ?? {}
  const hiba = itemsError(items)
  if (hiba) return res.status(400).json({ error: hiba })
  res.status(201).json({
    message: 'Dummy adat: itt az áru átvétel végpontja.',
    receipt: { items, createdBy: req.user.username },
  })
})

// Áru kiadás rögzítése (egy kiadásra váró megrendeléshez)
// jog: goods_issue_create
// törzs: { orderId, items: [{ productId, quantity }] }  (részleges kiadás is lehet)
router.post('/moveout', requirePermission('goods_issue_create'), async (req, res) => {
  console.log('Router got request to record goods issue', req.body)
  const { orderId, items } = req.body ?? {}
  if (!isPositiveInt(orderId)) {
    return res.status(400).json({ error: 'Add meg a megrendelés azonosítóját (orderId).' })
  }
  const hiba = itemsError(items)
  if (hiba) return res.status(400).json({ error: hiba })
  res.status(201).json({
    message: 'Dummy adat: itt az áru kiadás végpontja.',
    issue: { orderId, items, createdBy: req.user.username },
  })
})

// Raktárban lévő áru mozgatásának rögzítése
// jog: goods_movement_create
// törzs: { productId, quantity, fromLocation, toLocation }
router.post('/movement', requirePermission('goods_movement_create'), async (req, res) => {
  console.log('Router got request to record goods movement', req.body)
  const { productId, quantity, fromLocation, toLocation } = req.body ?? {}
  if (!isPositiveInt(productId) || !isPositiveInt(quantity)) {
    return res.status(400).json({ error: 'A productId és a quantity pozitív egész szám legyen.' })
  }
  if (typeof fromLocation !== 'string' || typeof toLocation !== 'string' || !fromLocation.trim() || !toLocation.trim()) {
    return res.status(400).json({ error: 'Add meg a honnan (fromLocation) és a hová (toLocation) mezőt.' })
  }
  if (fromLocation.trim() === toLocation.trim()) {
    return res.status(400).json({ error: 'A forrás és a cél hely nem lehet ugyanaz.' })
  }
  res.status(201).json({
    message: 'Dummy adat: itt az áru mozgatásának végpontja.',
    movement: { productId, quantity, fromLocation: fromLocation.trim(), toLocation: toLocation.trim(), createdBy: req.user.username },
  })
})

export default router
