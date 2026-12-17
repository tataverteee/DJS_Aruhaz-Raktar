import { Op, col } from 'sequelize'
import { HttpError } from '../errors.js'
import { Megye, Varos, Ugyfel, Item, Fizetesimod, Szamla, Szamlatetel, StockMovement, User } from '../models/index.js'
import { isIsoDate, isPositiveInt, itemsError } from '../validate.js'
import { addDays, localDate } from '../dates.js'
import { itemTypeInclude, loadItemsOrFail, mergeItems, removeStock, reservedByItem, salePrice } from './inventory.js'
import { SAJAT_CEG_ID, lapit } from './customers.js'

// Vásárlói megrendelések (Szamla tábla + szamlatetelek). A megrendelt, még ki nem adott
// mennyiség foglalt: a szabad készlet = készlet - foglalt. Megrendelést csak a szabad
// készlet erejéig lehet rögzíteni, így a foglalás mindig fedezve van.

export const ORDER_STATUSES = ['nyitott', 'reszben_kiadva', 'kiadva']

// Állapot a tételekből: nyitott (semmit sem adtak ki), reszben_kiadva, kiadva (mindent kiadtak)
export function orderStatus(tetelek) {
  if (tetelek.every((t) => t.kiadott >= t.mennyiseg)) return 'kiadva'
  return tetelek.some((t) => t.kiadott > 0) ? 'reszben_kiadva' : 'nyitott'
}

const orderInclude = [
  {
    model: Ugyfel,
    as: 'vevo',
    include: [{ model: Varos, as: 'varos', include: [{ model: Megye, as: 'megye' }] }],
  },
  { model: Fizetesimod, as: 'fizetesimod' },
  { model: User, as: 'user', attributes: ['userId', 'username'] },
  { model: Szamlatetel, as: 'tetelek', include: [{ model: Item, as: 'item', attributes: ['id', 'name'] }] },
]

// Szamla (orderInclude kapcsolatokkal) -> API válasz
export function formatOrder(sz) {
  const tetelek = [...sz.tetelek].sort((a, b) => a.id - b.id)
  const items = tetelek.map((t) => ({
    productId: t.cikkszam,
    name: t.item?.name ?? null,
    quantity: t.mennyiseg,
    issued: t.kiadott,
    remaining: t.mennyiseg - t.kiadott,
    unitPrice: t.egysegar,
    lineTotal: t.mennyiseg * t.egysegar,
  }))
  return {
    id: sz.id,
    customerId: sz.vevoid,
    customer: sz.vevo ? lapit(sz.vevo) : null,
    sellerId: sz.eladoid,
    paymentMethodId: sz.fizetesimodid,
    paymentMethod: sz.fizetesimod?.megnev ?? null,
    issueDate: sz.keltdatum,
    fulfillmentDate: sz.teljesitesdatum,
    dueDate: sz.fizeteshatardate,
    createdBy: sz.user?.username ?? null,
    status: orderStatus(tetelek),
    total: items.reduce((s, i) => s + i.lineTotal, 0),
    items,
  }
}

export async function loadOrder(id, transaction) {
  const sz = await Szamla.findByPk(id, { include: orderInclude, transaction })
  return sz ? formatOrder(sz) : null
}

// Megrendelések, a legújabb elöl. Szűrők: customerId (vásárló), status (állapot)
export async function listOrders({ customerId, status } = {}) {
  const where = {}
  if (customerId !== undefined) where.vevoid = customerId
  const rows = await Szamla.findAll({ where, include: orderInclude, order: [['id', 'DESC']] })
  const orders = rows.map(formatOrder)
  return status ? orders.filter((o) => o.status === status) : orders
}

// Kiadásra váró megrendelések (van még ki nem adott tételük), a legrégebbi elöl
export async function pendingOrders() {
  const nyitottSorok = await Szamlatetel.findAll({
    attributes: ['rendelesid'],
    where: { kiadott: { [Op.lt]: col('mennyiseg') } },
    raw: true,
  })
  const ids = [...new Set(nyitottSorok.map((s) => s.rendelesid))]
  if (ids.length === 0) return []
  const rows = await Szamla.findAll({
    where: { id: ids },
    include: orderInclude,
    order: [
      ['keltdatum', 'ASC'],
      ['id', 'ASC'],
    ],
  })
  return rows.map(formatOrder)
}

const megadva = (v) => v !== undefined && v !== null

// A megrendelés kérésének ellenőrzése (még az adatbázis előtt).
// törzs: { customerId, items: [{ productId, quantity }], paymentMethodId?, fulfillmentDate?, dueDate? }
export function readOrderInput(body) {
  const { customerId, items, paymentMethodId, fulfillmentDate, dueDate } = body ?? {}
  if (!customerId) throw new HttpError(400, 'Add meg a vásárlót (customerId).')
  if (!isPositiveInt(customerId)) {
    throw new HttpError(400, 'A vásárló azonosítója (customerId) pozitív egész szám legyen.')
  }
  const hiba = itemsError(items)
  if (hiba) throw new HttpError(400, hiba)
  if (megadva(paymentMethodId) && !isPositiveInt(paymentMethodId)) {
    throw new HttpError(400, 'A fizetési mód azonosítója (paymentMethodId) pozitív egész szám legyen.')
  }

  const ma = localDate()
  if (megadva(fulfillmentDate)) {
    if (!isIsoDate(fulfillmentDate)) {
      throw new HttpError(400, 'A teljesítés dátuma (fulfillmentDate) ÉÉÉÉ-HH-NN formátumú legyen.')
    }
    if (fulfillmentDate < ma) {
      throw new HttpError(400, 'A teljesítés dátuma (fulfillmentDate) nem lehet korábbi a mai napnál.')
    }
  }
  if (megadva(dueDate)) {
    if (!isIsoDate(dueDate)) throw new HttpError(400, 'A fizetési határidő (dueDate) ÉÉÉÉ-HH-NN formátumú legyen.')
    if (dueDate < ma) throw new HttpError(400, 'A fizetési határidő (dueDate) nem lehet korábbi a mai napnál.')
  }
  const teljesites = megadva(fulfillmentDate) ? fulfillmentDate : ma

  return {
    customerId,
    items: items.map((it) => ({ productId: it.productId, quantity: it.quantity })),
    paymentMethodId: megadva(paymentMethodId) ? paymentMethodId : null,
    keltdatum: ma,
    teljesitesdatum: teljesites,
    fizeteshatardate: megadva(dueDate) ? dueDate : addDays(teljesites, 8),
  }
}

// Új vásárlói megrendelés (input: a readOrderInput eredménye). Az egységár a termék
// aktuális eladási ára. Ha valamelyik termékből nincs elég szabad készlet: 409.
export async function createOrder(input, user, transaction) {
  if (input.customerId === SAJAT_CEG_ID) {
    throw new HttpError(400, 'Az áruház saját magának nem rögzíthet megrendelést.')
  }
  const vevo = await Ugyfel.findByPk(input.customerId, { transaction })
  if (!vevo) throw new HttpError(400, `Nincs ilyen vásárló: #${input.customerId}.`)
  if (input.paymentMethodId !== null && !(await Fizetesimod.findByPk(input.paymentMethodId, { transaction }))) {
    throw new HttpError(400, `Nincs ilyen fizetési mód: #${input.paymentMethodId}.`)
  }

  const igeny = mergeItems(input.items)
  const termekek = await loadItemsOrFail([...igeny.keys()], transaction, { include: [itemTypeInclude] })
  const foglalt = await reservedByItem(transaction)
  const hiany = []
  for (const [productId, db] of igeny) {
    const t = termekek.find((x) => x.id === productId)
    const szabad = t.stock - (foglalt.get(productId) ?? 0)
    if (db > szabad) hiany.push({ productId, name: t.name, available: Math.max(szabad, 0), requested: db })
  }
  if (hiany.length) {
    const lista = hiany.map((h) => `#${h.productId} ${h.name} (szabad: ${h.available} db, kellene: ${h.requested} db)`)
    throw new HttpError(409, `Nincs elég szabad készlet: ${lista.join('; ')}.`, { shortages: hiany })
  }

  const elado = await Ugyfel.findByPk(SAJAT_CEG_ID, { transaction })
  const sz = await Szamla.create(
    {
      eladoid: elado ? elado.id : null,
      vevoid: vevo.id,
      fizetesimodid: input.paymentMethodId,
      keltdatum: input.keltdatum,
      teljesitesdatum: input.teljesitesdatum,
      fizeteshatardate: input.fizeteshatardate,
      userid: user?.userId ?? null,
    },
    { transaction },
  )
  await Szamlatetel.bulkCreate(
    [...igeny].map(([cikkszam, mennyiseg]) => {
      const t = termekek.find((x) => x.id === cikkszam)
      return {
        rendelesid: sz.id,
        cikkszam,
        mennyiseg,
        egysegar: salePrice(t.price, t.itemtype?.profitkey),
        kiadott: 0,
      }
    }),
    { transaction },
  )
  return loadOrder(sz.id, transaction)
}

// Áru kiadás egy megrendeléshez (részleges kiadás is lehet).
// items: [{ productId, quantity, location|null }] – hely nélkül először az alapértelmezett
// helyről, aztán a többiről fogy. Egy termék többször is szerepelhet (különböző helyekről).
export async function issueGoods({ orderId, items }, user, transaction) {
  const sz = await Szamla.findByPk(orderId, { include: [{ model: Szamlatetel, as: 'tetelek' }], transaction })
  if (!sz) throw new HttpError(400, `Nincs ilyen megrendelés: #${orderId}.`)

  const igeny = mergeItems(items)
  const termekek = await loadItemsOrFail([...igeny.keys()], transaction)
  for (const [productId, db] of igeny) {
    const nev = `#${productId} ${termekek.find((t) => t.id === productId).name}`
    const sor = sz.tetelek.find((s) => s.cikkszam === productId)
    if (!sor) throw new HttpError(400, `A(z) ${nev} termék nem szerepel a(z) #${orderId} megrendelésben.`)
    const hatra = sor.mennyiseg - sor.kiadott
    if (hatra === 0) {
      throw new HttpError(409, `A(z) #${orderId} megrendelés ${nev} tétele már teljesen ki van adva.`, {
        productId,
        remaining: 0,
      })
    }
    if (db > hatra) {
      throw new HttpError(
        409,
        `A(z) #${orderId} megrendelés ${nev} tételéből még ${hatra} db adható ki, a kérésben ${db} db szerepel.`,
        { productId, remaining: hatra },
      )
    }
  }

  const kiadott = []
  for (const it of items) {
    const termek = termekek.find((t) => t.id === it.productId)
    const levett = await removeStock(termek, it.quantity, it.location, transaction)
    for (const l of levett) {
      await StockMovement.create(
        {
          type: 'kiadas',
          itemid: termek.id,
          quantity: l.quantity,
          fromplace: l.location,
          toplace: null,
          orderid: sz.id,
          userid: user?.userId ?? null,
          createdAt: new Date(),
        },
        { transaction },
      )
    }
    kiadott.push({ productId: termek.id, name: termek.name, quantity: it.quantity, from: levett, stock: termek.stock })
  }
  for (const [productId, db] of igeny) {
    const sor = sz.tetelek.find((s) => s.cikkszam === productId)
    await sor.update({ kiadott: sor.kiadott + db }, { transaction })
  }
  return { orderId: sz.id, items: kiadott, order: await loadOrder(sz.id, transaction) }
}
