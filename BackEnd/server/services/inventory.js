import { Op, col } from 'sequelize'
import { HttpError } from '../errors.js'
import { Item, ItemType, ItemLocation, StockMovement, PurchaseOrderItem, Szamlatetel } from '../models/index.js'
import { MAX_QUANTITY } from '../validate.js'

// Készletkezelés: termékek formázása, foglalt készlet, átvétel, kiadás, mozgatás.
// Alapszabály: items.stock mindig egyenlő az itemlocations sorok összegével, ezért
// a készletet csak az itteni függvényekkel szabad módosítani (tranzakción belül).

// Eladási ár = beszerzési ár * (1 + haszonkulcs), egész forintra kerekítve.
// Egész számokkal (bázisponttal) számolunk, hogy a lebegőpontos kerekítés ne okozzon eltérést.
export function salePrice(price, profitkey) {
  const bp = Math.round((Number(profitkey) || 0) * 10000) // pl. 0.35 -> 3500
  return Math.round((price * (10000 + bp)) / 10000)
}

// A terméklekérdezésekhez kellő kapcsolatok
export const itemTypeInclude = { model: ItemType, as: 'itemtype' }
export const itemLocationsInclude = { model: ItemLocation, as: 'locations' }

// A raktárhelyek sorrendje: az alapértelmezett hely elöl, utána név szerint
function rendezettHelyek(item, helyek) {
  const elso = (h) => (h.storageplace === item.storageplace ? 0 : 1)
  return [...helyek].sort((a, b) => elso(a) - elso(b) || a.storageplace.localeCompare(b.storageplace))
}

// Item (itemtype, és ha kell, locations kapcsolattal betöltve) -> API válasz
//   reserved: a kiadásra váró megrendelések által lefoglalt mennyiség
//   onOrder:  a raktárba rendelt, még meg nem érkezett mennyiség (ha meg van adva)
export function formatItem(item, { reserved = 0, onOrder, withLocations = false } = {}) {
  if (item.typeid !== null && item.itemtype === undefined) {
    throw new Error('formatItem: a lekérdezésből hiányzik az itemtype kapcsolat')
  }
  const tipus = item.itemtype ?? null
  const ki = {
    id: item.id,
    name: item.name,
    typeId: item.typeid,
    type: tipus ? tipus.name : null,
    price: item.price,
    salePrice: salePrice(item.price, tipus?.profitkey),
    stock: item.stock,
    reserved,
    available: item.stock - reserved,
    storageplace: item.storageplace,
  }
  if (onOrder !== undefined) ki.onOrder = onOrder
  if (withLocations) {
    if (!item.locations) throw new Error('formatItem: a lekérdezésből hiányzik a locations kapcsolat')
    ki.locations = rendezettHelyek(item, item.locations.filter((h) => h.quantity > 0)).map((h) => ({
      location: h.storageplace,
      quantity: h.quantity,
    }))
  }
  return ki
}

// Termékenként a kiadásra váró (lefoglalt) mennyiség: Σ(mennyiseg - kiadott) a nyitott tételeken
export async function reservedByItem(transaction) {
  const sorok = await Szamlatetel.findAll({
    attributes: ['cikkszam', 'mennyiseg', 'kiadott'],
    where: { kiadott: { [Op.lt]: col('mennyiseg') } },
    raw: true,
    transaction,
  })
  const m = new Map()
  for (const s of sorok) m.set(s.cikkszam, (m.get(s.cikkszam) ?? 0) + s.mennyiseg - s.kiadott)
  return m
}

// Termékenként a raktárba rendelt, még meg nem érkezett mennyiség
export async function onOrderByItem(transaction) {
  const sorok = await PurchaseOrderItem.findAll({
    attributes: ['itemid', 'quantity', 'received'],
    where: { received: { [Op.lt]: col('quantity') } },
    raw: true,
    transaction,
  })
  const m = new Map()
  for (const s of sorok) m.set(s.itemid, (m.get(s.itemid) ?? 0) + s.quantity - s.received)
  return m
}

// Az azonos termékre vonatkozó tételek összevonása: Map(productId -> összes mennyiség),
// a kérésben szereplő sorrendben
export function mergeItems(items) {
  const m = new Map()
  for (const it of items) m.set(it.productId, (m.get(it.productId) ?? 0) + it.quantity)
  for (const [productId, db] of m) {
    if (db > MAX_QUANTITY) {
      throw new HttpError(400, `A(z) #${productId} termék összesített mennyisége legfeljebb ${MAX_QUANTITY} lehet.`)
    }
  }
  return m
}

// A megadott azonosítójú termékek betöltése; ha valamelyik nem létezik: 400
export async function loadItemsOrFail(ids, transaction, options = {}) {
  const termekek = await Item.findAll({ ...options, where: { id: ids }, transaction })
  const hianyzo = ids.filter((id) => !termekek.some((t) => t.id === id))
  if (hianyzo.length) {
    throw new HttpError(400, `Nincs ilyen termék: ${hianyzo.map((id) => `#${id}`).join(', ')}.`)
  }
  return termekek
}

// Készlet hozzáadása egy raktárhelyhez (átvétel). Az item példány is frissül.
export async function addStock(item, location, quantity, transaction) {
  const hely = await ItemLocation.findOne({ where: { itemid: item.id, storageplace: location }, transaction })
  if (hely) await hely.update({ quantity: hely.quantity + quantity }, { transaction })
  else await ItemLocation.create({ itemid: item.id, storageplace: location, quantity }, { transaction })

  const valtozas = { stock: item.stock + quantity }
  if (!item.storageplace) valtozas.storageplace = location // az első hely lesz az alapértelmezett
  await item.update(valtozas, { transaction })
}

// Készlet levétele (kiadás). Ha a hely meg van adva, csak onnan vesz; különben először
// az alapértelmezett helyről, aztán a többiről (név szerint). Visszaadja, honnan mennyi fogyott.
export async function removeStock(item, quantity, location, transaction) {
  const helyek = await ItemLocation.findAll({ where: { itemid: item.id }, transaction })
  let forras
  if (location) {
    forras = helyek.filter((h) => h.storageplace === location)
    const van = forras[0]?.quantity ?? 0
    if (van < quantity) {
      throw new HttpError(
        409,
        `Nincs elég készlet a(z) ${location} helyen: #${item.id} ${item.name} (van: ${van} db, kellene: ${quantity} db).`,
        { productId: item.id, location, available: van },
      )
    }
  } else {
    forras = rendezettHelyek(item, helyek.filter((h) => h.quantity > 0))
    const van = forras.reduce((s, h) => s + h.quantity, 0)
    if (van < quantity) {
      throw new HttpError(
        409,
        `Nincs elég készlet: #${item.id} ${item.name} (van: ${van} db, kellene: ${quantity} db).`,
        { productId: item.id, available: van },
      )
    }
  }

  const levett = []
  let maradek = quantity
  for (const h of forras) {
    if (maradek === 0) break
    const db = Math.min(h.quantity, maradek)
    if (h.quantity === db) await h.destroy({ transaction })
    else await h.update({ quantity: h.quantity - db }, { transaction })
    levett.push({ location: h.storageplace, quantity: db })
    maradek -= db
  }
  await item.update({ stock: item.stock - quantity }, { transaction })
  return levett
}

// Áru áthelyezése a raktáron belül (a teljes készlet nem változik)
export async function moveStock(item, quantity, from, to, transaction) {
  const forras = await ItemLocation.findOne({ where: { itemid: item.id, storageplace: from }, transaction })
  const van = forras?.quantity ?? 0
  if (van < quantity) {
    throw new HttpError(
      409,
      `Nincs elég készlet a(z) ${from} helyen: #${item.id} ${item.name} (van: ${van} db, kellene: ${quantity} db).`,
      { productId: item.id, location: from, available: van },
    )
  }
  if (van === quantity) await forras.destroy({ transaction })
  else await forras.update({ quantity: van - quantity }, { transaction })

  const cel = await ItemLocation.findOne({ where: { itemid: item.id, storageplace: to }, transaction })
  if (cel) await cel.update({ quantity: cel.quantity + quantity }, { transaction })
  else await ItemLocation.create({ itemid: item.id, storageplace: to, quantity }, { transaction })

  // ha az alapértelmezett hely teljesen kiürült, az új hely lesz az alapértelmezett
  if (van === quantity && item.storageplace === from) await item.update({ storageplace: to }, { transaction })
}

// Átvételkor a beérkezett mennyiséget a legrégebbi nyitott beszerzési rendelésekhez
// rendeljük (FIFO). Visszaadja, melyik rendeléshez mennyi került.
export async function allocateReceipt(itemid, quantity, transaction) {
  const nyitott = await PurchaseOrderItem.findAll({
    where: { itemid, received: { [Op.lt]: col('quantity') } },
    order: [
      ['purchaseid', 'ASC'],
      ['id', 'ASC'],
    ],
    transaction,
  })
  const kiosztas = []
  let maradek = quantity
  for (const sor of nyitott) {
    if (maradek === 0) break
    const db = Math.min(sor.quantity - sor.received, maradek)
    await sor.update({ received: sor.received + db }, { transaction })
    kiosztas.push({ purchaseId: sor.purchaseid, quantity: db })
    maradek -= db
  }
  return kiosztas
}

// Áru átvétel rögzítése. items: [{ productId, quantity, location|null }]
// A hely alapból a termék alapértelmezett helye.
export async function receiveGoods(items, user, transaction) {
  mergeItems(items) // az összesített mennyiség ellenőrzése
  const termekek = await loadItemsOrFail([...new Set(items.map((it) => it.productId))], transaction)

  const atvett = []
  const kiosztas = []
  for (const [i, it] of items.entries()) {
    const termek = termekek.find((t) => t.id === it.productId)
    const hely = it.location ?? termek.storageplace
    if (!hely) {
      throw new HttpError(
        400,
        `A(z) ${i + 1}. tételnél add meg a raktárhelyet (location), mert a(z) #${termek.id} ${termek.name} terméknek nincs alapértelmezett helye.`,
      )
    }
    await addStock(termek, hely, it.quantity, transaction)
    await StockMovement.create(
      {
        type: 'atvetel',
        itemid: termek.id,
        quantity: it.quantity,
        fromplace: null,
        toplace: hely,
        orderid: null,
        userid: user?.userId ?? null,
        createdAt: new Date(),
      },
      { transaction },
    )
    for (const k of await allocateReceipt(termek.id, it.quantity, transaction)) {
      kiosztas.push({ purchaseId: k.purchaseId, productId: termek.id, quantity: k.quantity })
    }
    atvett.push({ productId: termek.id, name: termek.name, location: hely, quantity: it.quantity, stock: termek.stock })
  }
  return { items: atvett, purchases: kiosztas }
}

// Áru mozgatásának rögzítése a raktáron belül
export async function moveGoods({ productId, quantity, fromLocation, toLocation }, user, transaction) {
  const [termek] = await loadItemsOrFail([productId], transaction)
  await moveStock(termek, quantity, fromLocation, toLocation, transaction)
  await StockMovement.create(
    {
      type: 'mozgatas',
      itemid: termek.id,
      quantity,
      fromplace: fromLocation,
      toplace: toLocation,
      orderid: null,
      userid: user?.userId ?? null,
      createdAt: new Date(),
    },
    { transaction },
  )
  return { productId: termek.id, name: termek.name, quantity, fromLocation, toLocation, storageplace: termek.storageplace }
}
