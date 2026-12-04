import { Router } from 'express'
import { requirePermission } from '../auth.js'
import { idParam } from '../validate.js'

const router = Router()

// Teljes cím: /api/items

// Az :id mindig szám. Enélkül a POST /api/items/types a "/:id" útvonalra futna
// (id = "types"), és a terméktípus helyett a termékjoggal "termékmódosítás" lenne.
router.param('id', idParam)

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
