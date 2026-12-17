import { Op } from 'sequelize'
import { HttpError } from '../errors.js'
import { Varos, Ugyfel, Item, Fizetesimod, Szamla, Szamlatetel, StockMovement, Report, User } from '../models/index.js'
import { dateOnlyRange, dateTimeRange } from '../dates.js'
import { dateRangeError } from '../validate.js'
import { formatItem, itemLocationsInclude, itemTypeInclude, reservedByItem } from './inventory.js'
import { ORDER_STATUSES, orderStatus } from './orders.js'
import { listPurchases } from './purchases.js'
import { SAJAT_CEG_ID } from './customers.js'

// Statisztikák és kimutatások. Az időszak (from, to: ÉÉÉÉ-HH-NN, mindkét nap benne van)
// a megrendeléseknél a kelt dátumra, a beszerzéseknél és a készletmozgásoknál a rögzítés
// idejére vonatkozik. A készlet mindig a lekérdezés pillanatában érvényes állapot.

export const REPORT_TYPES = {
  sales: 'Értékesítési kimutatás',
  stock: 'Készletkimutatás',
  purchase: 'Beszerzési kimutatás',
  customers: 'Vásárlói kimutatás',
}

const LOW_STOCK = 10 // ennél kevesebb szabad készlet esetén a termék "fogyóban" van

const osszeg = (tetelek) => tetelek.reduce((s, t) => s + t.mennyiseg * t.egysegar, 0)
const darab = (tetelek) => tetelek.reduce((s, t) => s + t.mennyiseg, 0)
const szum = (lista, mezo) => lista.reduce((s, x) => s + x[mezo], 0)

// Megrendelések az időszakban (kelt dátum szerint), tételekkel, vásárlóval, fizetési móddal
function rendelesek(from, to) {
  const where = {}
  const kelt = dateOnlyRange(from, to, Op)
  if (kelt) where.keltdatum = kelt
  return Szamla.findAll({
    where,
    include: [
      {
        model: Szamlatetel,
        as: 'tetelek',
        include: [{ model: Item, as: 'item', attributes: ['id', 'name', 'typeid'], include: [itemTypeInclude] }],
      },
      { model: Ugyfel, as: 'vevo', include: [{ model: Varos, as: 'varos' }] },
      { model: Fizetesimod, as: 'fizetesimod' },
    ],
    order: [['id', 'ASC']],
  })
}

// Jelenlegi készlet termékenként (foglalt és szabad mennyiséggel, raktárhelyekkel), név szerint
async function keszlet() {
  const [termekek, foglalt] = await Promise.all([
    Item.findAll({ include: [itemTypeInclude, itemLocationsInclude] }),
    reservedByItem(),
  ])
  return termekek
    .map((t) => formatItem(t, { reserved: foglalt.get(t.id) ?? 0, withLocations: true }))
    .sort((a, b) => a.name.localeCompare(b.name, 'hu'))
}

// Termékenkénti forgalom (bevétel szerint csökkenő sorrendben)
function termekForgalom(rends) {
  const m = new Map()
  for (const sz of rends) {
    for (const t of sz.tetelek) {
      const r = m.get(t.cikkszam) ?? {
        productId: t.cikkszam,
        name: t.item?.name ?? null,
        type: t.item?.itemtype?.name ?? null,
        orders: 0,
        quantity: 0,
        revenue: 0,
      }
      r.orders += 1
      r.quantity += t.mennyiseg
      r.revenue += t.mennyiseg * t.egysegar
      m.set(t.cikkszam, r)
    }
  }
  return [...m.values()].sort((a, b) => b.revenue - a.revenue || a.productId - b.productId)
}

// Vásárlónkénti forgalom (bevétel szerint csökkenő sorrendben)
function vevoForgalom(rends) {
  const m = new Map()
  for (const sz of rends) {
    const r = m.get(sz.vevoid) ?? {
      customerId: sz.vevoid,
      name: sz.vevo?.nev ?? null,
      company: sz.vevo?.cegnev ?? null,
      city: sz.vevo?.varos?.varos ?? null,
      orders: 0,
      revenue: 0,
      lastOrder: null,
    }
    r.orders += 1
    r.revenue += osszeg(sz.tetelek)
    if (!r.lastOrder || sz.keltdatum > r.lastOrder) r.lastOrder = sz.keltdatum
    m.set(sz.vevoid, r)
  }
  return [...m.values()].sort((a, b) => b.revenue - a.revenue || a.customerId - b.customerId)
}

// Fizetési módonkénti bontás
function fizetesiModok(rends) {
  const m = new Map()
  for (const sz of rends) {
    const nev = sz.fizetesimod?.megnev ?? 'Nincs megadva'
    const r = m.get(nev) ?? { paymentMethod: nev, orders: 0, revenue: 0 }
    r.orders += 1
    r.revenue += osszeg(sz.tetelek)
    m.set(nev, r)
  }
  return [...m.values()].sort((a, b) => b.revenue - a.revenue || a.paymentMethod.localeCompare(b.paymentMethod, 'hu'))
}

// Havi bontás (kelt dátum szerint)
function haviBontas(rends) {
  const m = new Map()
  for (const sz of rends) {
    const ho = String(sz.keltdatum).slice(0, 7)
    const r = m.get(ho) ?? { month: ho, orders: 0, quantity: 0, revenue: 0 }
    r.orders += 1
    r.quantity += darab(sz.tetelek)
    r.revenue += osszeg(sz.tetelek)
    m.set(ho, r)
  }
  return [...m.values()].sort((a, b) => a.month.localeCompare(b.month))
}

const vevokSzama = () => Ugyfel.count({ where: { id: { [Op.ne]: SAJAT_CEG_ID } } })

// Összesített statisztika (GET /api/statistics)
export async function getStatistics({ from, to } = {}) {
  const [rends, termekek, beszerzesek, vevok] = await Promise.all([
    rendelesek(from, to),
    keszlet(),
    listPurchases({ from, to }),
    vevokSzama(),
  ])

  const allapot = Object.fromEntries(ORDER_STATUSES.map((s) => [s, 0]))
  for (const sz of rends) allapot[orderStatus(sz.tetelek)] += 1
  const bevetel = rends.reduce((s, sz) => s + osszeg(sz.tetelek), 0)
  const aktivVevok = vevoForgalom(rends)

  return {
    period: { from: from ?? null, to: to ?? null },
    orders: {
      count: rends.length,
      byStatus: allapot,
      itemsSold: rends.reduce((s, sz) => s + darab(sz.tetelek), 0),
      revenue: bevetel,
      averageOrderValue: rends.length ? Math.round(bevetel / rends.length) : 0,
    },
    purchases: {
      count: beszerzesek.length,
      total: szum(beszerzesek, 'total'),
      open: beszerzesek.filter((p) => p.status !== 'atveve').length,
    },
    stock: {
      products: termekek.length,
      units: szum(termekek, 'stock'),
      reserved: szum(termekek, 'reserved'),
      available: szum(termekek, 'available'),
      purchaseValue: termekek.reduce((s, t) => s + t.stock * t.price, 0),
      saleValue: termekek.reduce((s, t) => s + t.stock * t.salePrice, 0),
      outOfStock: termekek.filter((t) => t.stock === 0).length,
      lowStock: termekek
        .filter((t) => t.available < LOW_STOCK)
        .map((t) => ({ productId: t.id, name: t.name, stock: t.stock, available: t.available }))
        .sort((a, b) => a.available - b.available || a.productId - b.productId),
    },
    customers: { total: vevok, activeInPeriod: aktivVevok.length },
    topProducts: termekForgalom(rends).slice(0, 5),
    topCustomers: aktivVevok.slice(0, 5),
    paymentMethods: fizetesiModok(rends),
  }
}

// ---- Kimutatások -------------------------------------------------------------

// A kimutatás kérésének ellenőrzése. törzs: { type, from?, to? }
export function readReportInput(body) {
  const { type } = body ?? {}
  // null = nincs korlát
  const from = body?.from ?? undefined
  const to = body?.to ?? undefined
  if (typeof type !== 'string' || !type.trim()) throw new HttpError(400, 'Add meg a kimutatás típusát (type).')
  const tipus = type.trim().toLowerCase()
  if (!Object.hasOwn(REPORT_TYPES, tipus)) {
    throw new HttpError(400, `Ismeretlen kimutatás típus: ${type.trim()}. Lehetséges: ${Object.keys(REPORT_TYPES).join(', ')}.`)
  }
  const hiba = dateRangeError(from, to)
  if (hiba) throw new HttpError(400, hiba)
  return { type: tipus, from, to }
}

// A kimutatás tartalmának elkészítése (még mentés nélkül)
export async function generateReport(type, { from, to } = {}) {
  const fej = { title: REPORT_TYPES[type], period: { from: from ?? null, to: to ?? null } }

  if (type === 'sales') {
    const rends = await rendelesek(from, to)
    const products = termekForgalom(rends)
    return {
      ...fej,
      totals: { orders: rends.length, quantity: szum(products, 'quantity'), revenue: szum(products, 'revenue') },
      byMonth: haviBontas(rends),
      byPaymentMethod: fizetesiModok(rends),
      products,
    }
  }

  if (type === 'stock') {
    const where = {}
    const ido = dateTimeRange(from, to, Op)
    if (ido) where.createdAt = ido
    const [termekek, mozgasok] = await Promise.all([
      keszlet(),
      StockMovement.findAll({ where, attributes: ['type', 'itemid', 'quantity'], raw: true }),
    ])
    const forgalom = new Map()
    for (const m of mozgasok) {
      const r = forgalom.get(m.itemid) ?? { received: 0, issued: 0 }
      if (m.type === 'atvetel') r.received += m.quantity
      if (m.type === 'kiadas') r.issued += m.quantity
      forgalom.set(m.itemid, r)
    }
    const products = termekek.map((t) => ({
      productId: t.id,
      name: t.name,
      type: t.type,
      storageplace: t.storageplace,
      stock: t.stock,
      reserved: t.reserved,
      available: t.available,
      price: t.price,
      value: t.stock * t.price,
      receivedInPeriod: forgalom.get(t.id)?.received ?? 0,
      issuedInPeriod: forgalom.get(t.id)?.issued ?? 0,
      locations: t.locations,
    }))
    return {
      ...fej,
      note: 'A készlet a kimutatás készítésekor érvényes állapot; az átvett és a kiadott mennyiség a megadott időszakra vonatkozik.',
      totals: {
        products: products.length,
        units: szum(products, 'stock'),
        reserved: szum(products, 'reserved'),
        available: szum(products, 'available'),
        value: szum(products, 'value'),
        receivedInPeriod: szum(products, 'receivedInPeriod'),
        issuedInPeriod: szum(products, 'issuedInPeriod'),
      },
      products,
    }
  }

  if (type === 'purchase') {
    const beszerzesek = (await listPurchases({ from, to })).reverse() // a legrégebbi elöl
    const m = new Map()
    for (const p of beszerzesek) {
      for (const it of p.items) {
        const r = m.get(it.productId) ?? { productId: it.productId, name: it.name, quantity: 0, received: 0, value: 0 }
        r.quantity += it.quantity
        r.received += it.received
        r.value += it.lineTotal
        m.set(it.productId, r)
      }
    }
    const products = [...m.values()].sort((a, b) => b.value - a.value || a.productId - b.productId)
    return {
      ...fej,
      totals: {
        orders: beszerzesek.length,
        quantity: szum(products, 'quantity'),
        received: szum(products, 'received'),
        value: szum(products, 'value'),
      },
      orders: beszerzesek.map((p) => ({
        id: p.id,
        createdAt: p.createdAt,
        createdBy: p.createdBy,
        status: p.status,
        total: p.total,
      })),
      products,
    }
  }

  if (type === 'customers') {
    const [rends, vevok] = await Promise.all([rendelesek(from, to), vevokSzama()])
    const customers = vevoForgalom(rends)
    return {
      ...fej,
      totals: {
        customers: vevok,
        activeCustomers: customers.length,
        orders: rends.length,
        revenue: szum(customers, 'revenue'),
      },
      customers,
    }
  }

  throw new HttpError(400, `Ismeretlen kimutatás típus: ${type}.`)
}

const reportInclude = [{ model: User, as: 'user', attributes: ['userId', 'username'] }]

export function formatReport(r, { withData = false } = {}) {
  const ki = {
    id: r.id,
    type: r.type,
    title: REPORT_TYPES[r.type] ?? r.type,
    from: r.datefrom,
    to: r.dateto,
    createdAt: r.createdAt,
    createdBy: r.user?.username ?? null,
  }
  if (withData) ki.data = JSON.parse(r.data)
  return ki
}

// Elkészült kimutatások (tartalom nélkül), a legújabb elöl
export async function listReports({ type } = {}) {
  const rows = await Report.findAll({
    where: type ? { type } : {},
    attributes: { exclude: ['data'] },
    include: reportInclude,
    order: [
      ['createdAt', 'DESC'],
      ['id', 'DESC'],
    ],
  })
  return rows.map((r) => formatReport(r))
}

export async function loadReport(id, transaction) {
  const r = await Report.findByPk(id, { include: reportInclude, transaction })
  return r ? formatReport(r, { withData: true }) : null
}

// Elkészített kimutatás mentése
export async function saveReport({ type, from, to, data }, user, transaction) {
  const r = await Report.create(
    {
      type,
      datefrom: from ?? null,
      dateto: to ?? null,
      userid: user?.userId ?? null,
      createdAt: new Date(),
      data: JSON.stringify(data),
    },
    { transaction },
  )
  return loadReport(r.id, transaction)
}
