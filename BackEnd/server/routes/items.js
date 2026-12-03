import { Router } from 'express'
import { requirePermission } from '../auth.js'

const router = Router()

// Teljes cím: /api/items

// Termékkészlet lekérdezése (termékek listája)
// jog: product_stock_view
router.get('/', requirePermission('product_stock_view'), async (req, res) => {
  console.log('Router got request to get product list')
  res.json({ message: 'Dummy adat: itt a termékek listája jelenik meg.' })
})

// Termék módosítása
// jog: product_list_edit
router.post('/:id', requirePermission('product_list_edit'), async (req, res) => {
  console.log(`Router got request to modify product with ID: ${req.params.id}`)
  res.json({ message: `Dummy adat: itt a(z) ${req.params.id}. termék módosítása történik.` })
})

// Terméktípus módosítása
// jog: product_type_list_edit
router.post('/types/:id', requirePermission('product_type_list_edit'), async (req, res) => {
  console.log(`Router got request to modify product type with ID: ${req.params.id}`)
  res.json({ message: `Dummy adat: itt a(z) ${req.params.id}. terméktípus módosítása történik.` })
})

export default router
