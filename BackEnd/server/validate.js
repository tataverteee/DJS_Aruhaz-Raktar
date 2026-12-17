// Közös, apró ellenőrzők a végpontokhoz.
// Mindegyik hibaüzenetet (string) ad vissza, ha hibás az adat, különben null.

// Ésszerű felső korlátok (a túl nagy számok ne okozzanak túlcsordulást az adatbázisban)
export const MAX_QUANTITY = 1_000_000 // egy tétel mennyisége
export const MAX_PRICE = 100_000_000 // egységár (Ft)
export const MAX_ITEMS = 100 // tételek száma egy kérésben

// Pozitív egész szám (a JavaScript által pontosan ábrázolható tartományban)
export const isPositiveInt = (v) => Number.isSafeInteger(v) && v > 0

// "ÉÉÉÉ-HH-NN" formátumú, valós naptári dátum
export function isIsoDate(v) {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false
  const d = new Date(`${v}T00:00:00Z`)
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v
}

// Időszak ellenőrzése: a megadott dátumok érvényesek, és from <= to
export function dateRangeError(from, to) {
  if (from !== undefined && !isIsoDate(from)) return 'A "from" dátum formátuma ÉÉÉÉ-HH-NN legyen.'
  if (to !== undefined && !isIsoDate(to)) return 'A "to" dátum formátuma ÉÉÉÉ-HH-NN legyen.'
  if (from !== undefined && to !== undefined && from > to) return 'A "from" nem lehet későbbi, mint a "to".'
  return null
}

// Tétellista ellenőrzése: [{ productId, quantity }, ...]
export function itemsError(items) {
  if (!Array.isArray(items) || items.length === 0) return 'Adj meg legalább egy tételt (items).'
  if (items.length > MAX_ITEMS) return `Egy kérésben legfeljebb ${MAX_ITEMS} tétel lehet.`
  const bad = items.findIndex((it) => !it || !isPositiveInt(it.productId) || !isPositiveInt(it.quantity))
  if (bad !== -1) return `A(z) ${bad + 1}. tétel hibás: a productId és a quantity pozitív egész szám legyen.`
  const big = items.findIndex((it) => it.quantity > MAX_QUANTITY)
  if (big !== -1) return `A(z) ${big + 1}. tétel hibás: a quantity legfeljebb ${MAX_QUANTITY} lehet.`
  return null
}

// Az :id útvonalparaméter csak pozitív egész szám lehet (router.param-mal használd)
export function idParam(req, res, next, id) {
  if (!/^[1-9]\d*$/.test(id)) return res.status(400).json({ error: 'Érvénytelen azonosító.' })
  next()
}

// Raktárhely azonosítója, pl. "A-01": 1–5 karakter (betű, szám, kötőjel, pont, perjel),
// betűvel vagy számmal kezdődik. Nagybetűsítve adja vissza; hibás érték esetén null.
export function normalizeLocation(v) {
  if (typeof v !== 'string') return null
  const s = v.trim().toUpperCase()
  return /^[\p{L}\p{N}][\p{L}\p{N}./-]{0,4}$/u.test(s) ? s : null
}

export const LOCATION_HINT = '1–5 karakteres raktárhely-azonosító legyen (betű, szám, kötőjel), pl. A-01'

// A tételek opcionális raktárhelye (location) – ellenőrzi és nagybetűsíti.
// Visszaad: { error } vagy { items } (az items új tömb, a location mező normalizálva vagy null)
export function itemLocationsCheck(items) {
  const kesz = []
  for (const [i, it] of items.entries()) {
    let location = null
    if (it.location !== undefined && it.location !== null) {
      location = normalizeLocation(it.location)
      if (!location) return { error: `A(z) ${i + 1}. tétel helye (location) hibás: ${LOCATION_HINT}.` }
    }
    kesz.push({ productId: it.productId, quantity: it.quantity, location })
  }
  return { items: kesz }
}

// Express 5: a req.query értéke szöveg, szövegtömb vagy undefined.
// Egyetlen, levágott szöveget ad vissza (ha nincs megadva: '').
export function queryText(v) {
  const s = Array.isArray(v) ? v[0] : v
  return typeof s === 'string' ? s.trim() : ''
}

// Opcionális pozitív egész a query-ben (pl. ?customerId=3).
// undefined, ha nincs megadva; NaN, ha hibás.
export function queryId(v) {
  const s = queryText(v)
  if (!s) return undefined
  const n = Number(s)
  return /^[1-9]\d*$/.test(s) && Number.isSafeInteger(n) ? n : NaN
}

// Kis- és nagybetűt (ékezeteseket is) egyformán kezelő összehasonlításhoz
export const hunLower = (s) => String(s ?? '').toLocaleLowerCase('hu')
