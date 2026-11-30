import { Router } from 'express'

const router = Router()

// Teljes cím: /api/stock

// Raktárkészlet lekérdezése
// jog: warehouse_stock_view
// futtathatja: raktáros, admin
router.get('/', async (req, res) => {
  res.json({ message: 'Dummy adat: itt a raktárkészlet jelenik meg.' })
})

// Termék rendelése a raktárba (korábban: /api/purchase/itembuy)
// jog: product_order_to_warehouse
// futtathatja: admin
router.post('/order', async (req, res) => {
  res.json({ message: 'Dummy adat: itt a termék raktárba rendelésének végpontja.' })
})

// Áru átvétel rögzítése
// jog: goods_receipt_create
// futtathatja: raktáros, admin
router.post('/movein', async (req, res) => {
  res.json({ message: 'Dummy adat: itt az áru átvétel végpontja.' })
})

// Áru kiadás rögzítése
// jog: goods_issue_create
// futtathatja: raktáros, admin
router.post('/moveout', async (req, res) => {
  res.json({ message: 'Dummy adat: itt az áru kiadás végpontja.' })
})

// Raktárban lévő áru mozgatásának rögzítése
// jog: goods_movement_create
// futtathatja: raktáros, admin
router.post('/movement', async (req, res) => {
  res.json({ message: 'Dummy adat: itt az áru mozgatásának végpontja.' })
})

export default router
