import { Op } from 'sequelize'
import { Item, User, PurchaseOrder, PurchaseOrderItem } from '../models/index.js'
import { dateTimeRange } from '../dates.js'
import { formatItem, itemTypeInclude, loadItemsOrFail, mergeItems, onOrderByItem, reservedByItem } from './inventory.js'

// Beszerzés: termék rendelése a raktárba. Az áru átvételekor (POST /api/stock/movein)
// a beérkezett mennyiség automatikusan a legrégebbi nyitott rendelésekhez kerül.

// Állapot a tételekből: rendelve (semmi sem érkezett), reszben_atveve, atveve (minden megérkezett)
export function purchaseStatus(sorok) {
  if (sorok.every((s) => s.received >= s.quantity)) return 'atveve'
  return sorok.some((s) => s.received > 0) ? 'reszben_atveve' : 'rendelve'
}

const purchaseInclude = [
  { model: User, as: 'user', attributes: ['userId', 'username'] },
  { model: PurchaseOrderItem, as: 'items', include: [{ model: Item, as: 'item', attributes: ['id', 'name'] }] },
]

export function formatPurchase(p) {
  const sorok = [...p.items].sort((a, b) => a.id - b.id)
  const items = sorok.map((s) => ({
    productId: s.itemid,
    name: s.item?.name ?? null,
    quantity: s.quantity,
    received: s.received,
    remaining: s.quantity - s.received,
    unitPrice: s.price,
    lineTotal: s.quantity * s.price,
  }))
  return {
    id: p.id,
    createdAt: p.createdAt,
    createdBy: p.user?.username ?? null,
    status: purchaseStatus(sorok),
    total: items.reduce((s, i) => s + i.lineTotal, 0),
    items,
  }
}

export async function loadPurchase(id, transaction) {
  const p = await PurchaseOrder.findByPk(id, { include: purchaseInclude, transaction })
  return p ? formatPurchase(p) : null
}

// Beszerzési rendelések, a legújabb elöl. from, to (ÉÉÉÉ-HH-NN): a rögzítés napja szerinti szűrés
export async function listPurchases({ from, to } = {}) {
  const where = {}
  const idoszak = dateTimeRange(from, to, Op)
  if (idoszak) where.createdAt = idoszak
  const rows = await PurchaseOrder.findAll({ where, include: purchaseInclude, order: [['id', 'DESC']] })
  return rows.map(formatPurchase)
}

// Új beszerzési rendelés. items: [{ productId, quantity }] (az azonos termékek összevonva)
// Az egységár a termék aktuális beszerzési ára.
export async function createPurchase(items, user, transaction) {
  const igeny = mergeItems(items)
  const termekek = await loadItemsOrFail([...igeny.keys()], transaction)
  const p = await PurchaseOrder.create({ userid: user?.userId ?? null, createdAt: new Date() }, { transaction })
  await PurchaseOrderItem.bulkCreate(
    [...igeny].map(([itemid, quantity]) => ({
      purchaseid: p.id,
      itemid,
      quantity,
      received: 0,
      price: termekek.find((t) => t.id === itemid).price,
    })),
    { transaction },
  )
  return loadPurchase(p.id, transaction)
}

// Raktárba rendelhető termékek: minden termék a készlettel, a foglalt és a már
// megrendelt (úton lévő) mennyiséggel, név szerint
export async function orderableProducts() {
  const [termekek, foglalt, rendelt] = await Promise.all([
    Item.findAll({ include: [itemTypeInclude] }),
    reservedByItem(),
    onOrderByItem(),
  ])
  return termekek
    .map((t) => formatItem(t, { reserved: foglalt.get(t.id) ?? 0, onOrder: rendelt.get(t.id) ?? 0 }))
    .sort((a, b) => a.name.localeCompare(b.name, 'hu'))
}
