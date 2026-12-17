import { Router } from 'express'
import { requirePermission } from '../auth.js'
import { HttpError } from '../errors.js'
import { idParam, queryId, queryText } from '../validate.js'
import { withTransaction } from '../transaction.js'
import { logAction } from '../services/actionlog.js'
import {
  createItem,
  createType,
  deleteItem,
  deleteType,
  listItems,
  listTypes,
  loadItem,
  updateItem,
  updateType,
} from '../services/items.js'

const router = Router()

// Teljes cím: /api/items

// Az :id mindig szám. Enélkül a POST /api/items/types a "/:id" útvonalra futna
// (id = "types"), és a terméktípus helyett a termékjoggal "termékmódosítás" lenne.
router.param('id', idParam)

// A ?typeId= szűrő (a /api/stock is használja)
export function typeIdFilter(req) {
  const typeId = queryId(req.query.typeId)
  if (Number.isNaN(typeId)) throw new HttpError(400, 'A typeId pozitív egész szám legyen.')
  return typeId
}

// A kérésben megadott (módosított) mezők felsorolása a naplóhoz
const mezok = (body, lista) => lista.filter((k) => body?.[k] !== undefined).join(', ')

// --- Terméktípusok (a /:id útvonalak előtt kell lenniük) ---

// Terméktípusok listája (a hozzájuk tartozó termékek számával)
// jog: stock_view
// futtathatja: vendég, raktáros, menedzser, admin
router.get('/types', requirePermission('stock_view'), async (req, res) => {
  const types = await listTypes()
  res.json({ count: types.length, types })
})

// Új terméktípus
// jog: product_type_list_edit
// futtathatja: admin
// törzs: { name, profitkey? }  (profitkey = haszonkulcs, pl. 0.35 = 35%)
router.post('/types', requirePermission('product_type_list_edit'), async (req, res) => {
  const type = await withTransaction((t) => createType(req.body, t))
  await logAction(req, 'product_type_create', `#${type.id} ${type.name}`)
  res.status(201).json({ message: 'Terméktípus létrehozva.', type })
})

// Terméktípus módosítása
// jog: product_type_list_edit
// futtathatja: admin
// törzs: { name?, profitkey? }
router.post('/types/:id', requirePermission('product_type_list_edit'), async (req, res) => {
  const type = await withTransaction((t) => updateType(Number(req.params.id), req.body, t))
  await logAction(req, 'product_type_edit', `#${type.id} ${type.name} (${mezok(req.body, ['name', 'profitkey'])})`)
  res.json({ message: 'Terméktípus módosítva.', type })
})

// Terméktípus törlése (csak ha egy termék sem tartozik hozzá)
// jog: product_type_list_edit
// futtathatja: admin
router.post('/types/:id/delete', requirePermission('product_type_list_edit'), async (req, res) => {
  const type = await withTransaction((t) => deleteType(Number(req.params.id), t))
  await logAction(req, 'product_type_delete', `#${type.id} ${type.name}`)
  res.json({ message: `A(z) ${type.name} terméktípus törölve.`, type })
})

// --- Termékek ---

// Termékek listája (készlettel, foglalt és szabad mennyiséggel, eladási árral)
// jog: stock_view
// futtathatja: vendég, raktáros, menedzser, admin
// szűrők (opcionális): ?q= (név, típus vagy cikkszám) &typeId=
router.get('/', requirePermission('stock_view'), async (req, res) => {
  const items = await listItems({ q: queryText(req.query.q), typeId: typeIdFilter(req) })
  res.json({ message: `${items.length} termék.`, count: items.length, items })
})

// Egy termék adatai (raktárhelyenkénti bontással, úton lévő mennyiséggel)
// jog: stock_view
// futtathatja: vendég, raktáros, menedzser, admin
router.get('/:id', requirePermission('stock_view'), async (req, res) => {
  const item = await loadItem(Number(req.params.id))
  if (!item) throw new HttpError(404, 'Nincs ilyen termék.')
  res.json({ item })
})

// Új termék (készlet nélkül; a készlet áru átvétellel kerül a raktárba)
// jog: product_list_edit
// futtathatja: admin
// törzs: { name, price, typeId?, storageplace? }  (price: beszerzési ár, Ft)
router.post('/', requirePermission('product_list_edit'), async (req, res) => {
  const item = await withTransaction((t) => createItem(req.body, t))
  await logAction(req, 'product_create', `#${item.id} ${item.name}`)
  res.status(201).json({ message: 'Termék létrehozva.', item })
})

// Termék módosítása
// jog: product_list_edit
// futtathatja: admin
// törzs: { name?, price?, typeId?, storageplace? }
router.post('/:id', requirePermission('product_list_edit'), async (req, res) => {
  const item = await withTransaction((t) => updateItem(Number(req.params.id), req.body, t))
  await logAction(req, 'product_edit', `#${item.id} ${item.name} (${mezok(req.body, ['name', 'typeId', 'price', 'storageplace'])})`)
  res.json({ message: 'Termék módosítva.', item })
})

// Termék törlése (csak ha nincs készlete, és még semmilyen bizonylaton nem szerepelt)
// jog: product_list_edit
// futtathatja: admin
router.post('/:id/delete', requirePermission('product_list_edit'), async (req, res) => {
  const item = await withTransaction((t) => deleteItem(Number(req.params.id), t))
  await logAction(req, 'product_delete', `#${item.id} ${item.name}`)
  res.json({ message: `A(z) ${item.name} termék törölve.`, item })
})

export default router
