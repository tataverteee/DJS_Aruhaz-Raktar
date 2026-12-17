import { HttpError } from '../errors.js'
import { Item, ItemType, ItemLocation, StockMovement, PurchaseOrderItem, Szamlatetel } from '../models/index.js'
import { LOCATION_HINT, MAX_PRICE, hunLower, isPositiveInt, normalizeLocation } from '../validate.js'
import { formatItem, itemLocationsInclude, itemTypeInclude, onOrderByItem, reservedByItem } from './inventory.js'

// Termékek és terméktípusok (törzsadatok). A készletet itt nem lehet módosítani:
// az csak áru átvétellel, kiadással és mozgatással változik (services/inventory.js).

const nevSzerint = (a, b) => a.name.localeCompare(b.name, 'hu') || a.id - b.id
const sima = (b) => (b && typeof b === 'object' && !Array.isArray(b) ? b : {})

// Van-e már ilyen nevű sor (kis- és nagybetűtől függetlenül), a kiveveId kivételével
async function nevFoglalt(Model, nev, kiveveId, transaction) {
  const mind = await Model.findAll({ attributes: ['id', 'name'], transaction })
  return mind.some((x) => x.id !== kiveveId && hunLower(x.name) === hunLower(nev))
}

// ---- Termékek ----------------------------------------------------------------

// Termékek listája név szerint.
//   q:        keresés a névben, a típus nevében, vagy pontos azonosító (cikkszám)
//   typeId:   csak az adott típusú termékek
//   location: csak az adott raktárhelyen lévő termékek
//   withLocations: a raktárhelyenkénti bontás is kell
export async function listItems({ q, typeId, location, withLocations = false } = {}) {
  const where = {}
  if (typeId !== undefined) where.typeid = typeId
  const include = [itemTypeInclude]
  if (withLocations || location) include.push(itemLocationsInclude)
  const [termekek, foglalt] = await Promise.all([Item.findAll({ where, include }), reservedByItem()])

  let lista = termekek
  if (q) {
    const k = hunLower(q)
    lista = lista.filter(
      (t) => String(t.id) === q || hunLower(t.name).includes(k) || hunLower(t.itemtype?.name).includes(k),
    )
  }
  if (location) lista = lista.filter((t) => t.locations.some((h) => h.storageplace === location && h.quantity > 0))
  return lista.map((t) => formatItem(t, { reserved: foglalt.get(t.id) ?? 0, withLocations })).sort(nevSzerint)
}

// Egy termék minden adatával (raktárhelyek, foglalt és úton lévő mennyiség)
export async function loadItem(id, transaction) {
  const t = await Item.findByPk(id, { include: [itemTypeInclude, itemLocationsInclude], transaction })
  if (!t) return null
  const [foglalt, rendelt] = await Promise.all([reservedByItem(transaction), onOrderByItem(transaction)])
  return formatItem(t, { reserved: foglalt.get(id) ?? 0, onOrder: rendelt.get(id) ?? 0, withLocations: true })
}

// A termék adatainak ellenőrzése. partial: módosításnál csak a megadott mezők kellenek.
// törzs: { name, typeId?, price, storageplace? } -> az Item modell mezői
export function readItemInput(body, { partial = false } = {}) {
  const b = sima(body)
  if (b.stock !== undefined) {
    throw new HttpError(
      400,
      'A készlet (stock) itt nem módosítható: az áru átvétel (POST /api/stock/movein) és a kiadás (POST /api/stock/moveout) változtatja.',
    )
  }
  const be = {}

  if (b.name !== undefined) {
    if (typeof b.name !== 'string' || !b.name.trim()) throw new HttpError(400, 'A termék neve (name) nem lehet üres.')
    const nev = b.name.trim().replace(/\s+/g, ' ')
    if (nev.length > 50) throw new HttpError(400, 'A termék neve legfeljebb 50 karakter lehet.')
    be.name = nev
  } else if (!partial) {
    throw new HttpError(400, 'Add meg a termék nevét (name).')
  }

  if (b.typeId !== undefined) {
    if (b.typeId !== null && !isPositiveInt(b.typeId)) {
      throw new HttpError(400, 'A terméktípus azonosítója (typeId) pozitív egész szám (vagy null) legyen.')
    }
    be.typeid = b.typeId
  }

  if (b.price !== undefined) {
    if (!Number.isSafeInteger(b.price) || b.price < 0 || b.price > MAX_PRICE) {
      throw new HttpError(400, `A beszerzési ár (price) 0 és ${MAX_PRICE} közötti egész szám legyen (Ft).`)
    }
    be.price = b.price
  } else if (!partial) {
    throw new HttpError(400, 'Add meg a termék beszerzési árát (price, Ft).')
  }

  if (b.storageplace !== undefined) {
    if (b.storageplace === null || b.storageplace === '') {
      be.storageplace = null
    } else {
      const hely = normalizeLocation(b.storageplace)
      if (!hely) throw new HttpError(400, `A raktárhely (storageplace) ${LOCATION_HINT}.`)
      be.storageplace = hely
    }
  }

  if (partial && Object.keys(be).length === 0) {
    throw new HttpError(400, 'Add meg a módosítandó adatot (name, typeId, price, storageplace).')
  }
  return be
}

async function itemChecks(be, kiveveId, transaction) {
  if (be.name !== undefined && (await nevFoglalt(Item, be.name, kiveveId, transaction))) {
    throw new HttpError(409, `Már van ilyen nevű termék: ${be.name}.`)
  }
  if (be.typeid && !(await ItemType.findByPk(be.typeid, { transaction }))) {
    throw new HttpError(400, `Nincs ilyen terméktípus: #${be.typeid}.`)
  }
}

// Új termék (készlet nélkül; a készlet áru átvétellel kerül a raktárba)
export async function createItem(body, transaction) {
  const be = readItemInput(body)
  await itemChecks(be, null, transaction)
  const t = await Item.create(
    { name: be.name, typeid: be.typeid ?? null, price: be.price, storageplace: be.storageplace ?? null, stock: 0 },
    { transaction },
  )
  return loadItem(t.id, transaction)
}

// Termék módosítása: csak a megadott mezők változnak
export async function updateItem(id, body, transaction) {
  const t = await Item.findByPk(id, { transaction })
  if (!t) throw new HttpError(404, 'Nincs ilyen termék.')
  const be = readItemInput(body, { partial: true })
  await itemChecks(be, t.id, transaction)
  await t.update(be, { transaction })
  return loadItem(t.id, transaction)
}

// Termék törlése: csak ha nincs készlete, és még semmilyen bizonylaton nem szerepelt
export async function deleteItem(id, transaction) {
  const t = await Item.findByPk(id, { transaction })
  if (!t) throw new HttpError(404, 'Nincs ilyen termék.')
  if (t.stock > 0) throw new HttpError(409, `A termék nem törölhető, mert van belőle készlet (${t.stock} db).`)
  const hivatkozas =
    (await Szamlatetel.count({ where: { cikkszam: t.id }, transaction })) +
    (await PurchaseOrderItem.count({ where: { itemid: t.id }, transaction })) +
    (await StockMovement.count({ where: { itemid: t.id }, transaction }))
  if (hivatkozas > 0) {
    throw new HttpError(
      409,
      'A termék nem törölhető, mert már szerepel megrendelésben, beszerzésben vagy készletmozgásban.',
    )
  }
  await ItemLocation.destroy({ where: { itemid: t.id }, transaction })
  await t.destroy({ transaction })
  return { id: t.id, name: t.name }
}

// ---- Terméktípusok -----------------------------------------------------------

const formatType = (t, itemCount) => ({ id: t.id, name: t.name, profitkey: t.profitkey, itemCount })

async function typeItemCount(id, transaction) {
  return Item.count({ where: { typeid: id }, transaction })
}

// Terméktípusok név szerint, a hozzájuk tartozó termékek számával
export async function listTypes() {
  const [tipusok, termekek] = await Promise.all([
    ItemType.findAll(),
    Item.findAll({ attributes: ['typeid'], raw: true }),
  ])
  const db = new Map()
  for (const t of termekek) if (t.typeid !== null) db.set(t.typeid, (db.get(t.typeid) ?? 0) + 1)
  return tipusok.map((t) => formatType(t, db.get(t.id) ?? 0)).sort(nevSzerint)
}

// törzs: { name, profitkey? }  (profitkey = haszonkulcs, pl. 0.35 = 35%)
export function readTypeInput(body, { partial = false } = {}) {
  const b = sima(body)
  const be = {}
  if (b.name !== undefined) {
    if (typeof b.name !== 'string' || !b.name.trim()) throw new HttpError(400, 'A típus neve (name) nem lehet üres.')
    const nev = b.name.trim().replace(/\s+/g, ' ')
    if (nev.length > 20) throw new HttpError(400, 'A típus neve legfeljebb 20 karakter lehet.')
    be.name = nev
  } else if (!partial) {
    throw new HttpError(400, 'Add meg a típus nevét (name).')
  }
  if (b.profitkey !== undefined) {
    if (b.profitkey !== null && (typeof b.profitkey !== 'number' || !(b.profitkey >= 0 && b.profitkey <= 10))) {
      throw new HttpError(400, 'A haszonkulcs (profitkey) 0 és 10 közötti szám legyen (pl. 0.35 = 35%).')
    }
    // 4 tizedesjegyre kerekítve (bázispont), hogy ne legyen lebegőpontos "zaj"
    be.profitkey = b.profitkey === null ? null : Math.round(b.profitkey * 10000) / 10000
  }
  if (partial && Object.keys(be).length === 0) {
    throw new HttpError(400, 'Add meg a módosítandó adatot (name, profitkey).')
  }
  return be
}

export async function createType(body, transaction) {
  const be = readTypeInput(body)
  if (await nevFoglalt(ItemType, be.name, null, transaction)) {
    throw new HttpError(409, `Már van ilyen nevű terméktípus: ${be.name}.`)
  }
  const t = await ItemType.create({ name: be.name, profitkey: be.profitkey ?? null }, { transaction })
  return formatType(t, 0)
}

export async function updateType(id, body, transaction) {
  const t = await ItemType.findByPk(id, { transaction })
  if (!t) throw new HttpError(404, 'Nincs ilyen terméktípus.')
  const be = readTypeInput(body, { partial: true })
  if (be.name !== undefined && (await nevFoglalt(ItemType, be.name, t.id, transaction))) {
    throw new HttpError(409, `Már van ilyen nevű terméktípus: ${be.name}.`)
  }
  await t.update(be, { transaction })
  return formatType(t, await typeItemCount(t.id, transaction))
}

// Terméktípus törlése: csak ha egy termék sem tartozik hozzá
export async function deleteType(id, transaction) {
  const t = await ItemType.findByPk(id, { transaction })
  if (!t) throw new HttpError(404, 'Nincs ilyen terméktípus.')
  const db = await typeItemCount(t.id, transaction)
  if (db > 0) throw new HttpError(409, `A típushoz ${db} termék tartozik, ezért nem törölhető.`)
  await t.destroy({ transaction })
  return formatType(t, 0)
}
