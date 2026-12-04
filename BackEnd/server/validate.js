// Közös, apró ellenőrzők a végpontokhoz.
// Mindegyik hibaüzenetet (string) ad vissza, ha hibás az adat, különben null.

export const isPositiveInt = (v) => Number.isInteger(v) && v > 0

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
  const bad = items.findIndex((it) => !it || !isPositiveInt(it.productId) || !isPositiveInt(it.quantity))
  if (bad !== -1) return `A(z) ${bad + 1}. tétel hibás: a productId és a quantity pozitív egész szám legyen.`
  return null
}

// Az :id útvonalparaméter csak pozitív egész szám lehet (router.param-mal használd)
export function idParam(req, res, next, id) {
  if (!/^[1-9]\d*$/.test(id)) return res.status(400).json({ error: 'Érvénytelen azonosító.' })
  next()
}
