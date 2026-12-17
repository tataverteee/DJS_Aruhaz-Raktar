// Dátum-segédfüggvények. A napokat helyi idő szerint értjük (a szerver időzónája szerint).

const ket = (n) => String(n).padStart(2, '0')

// Date -> "ÉÉÉÉ-HH-NN" (helyi idő szerint)
export function localDate(d = new Date()) {
  return `${d.getFullYear()}-${ket(d.getMonth() + 1)}-${ket(d.getDate())}`
}

// "ÉÉÉÉ-HH-NN" + n nap -> "ÉÉÉÉ-HH-NN"
export function addDays(iso, n) {
  const d = new Date(`${iso}T12:00:00`) // délben számolunk, hogy az óraátállítás ne zavarjon
  d.setDate(d.getDate() + n)
  return localDate(d)
}

// "ÉÉÉÉ-HH-NN" -> az adott nap kezdete (helyi idő szerint 00:00) Date-ként
export function dayStart(iso) {
  return new Date(`${iso}T00:00:00`)
}

// Időszak-szűrő egy dátum-idő (DATE) oszlopra: [from 00:00, to+1 nap 00:00)
// Ha egyik sincs megadva, undefined.
export function dateTimeRange(from, to, Op) {
  if (!from && !to) return undefined
  const feltetel = {}
  if (from) feltetel[Op.gte] = dayStart(from)
  if (to) feltetel[Op.lt] = dayStart(addDays(to, 1))
  return feltetel
}

// Időszak-szűrő egy dátum (DATEONLY, "ÉÉÉÉ-HH-NN") oszlopra: from <= nap <= to
export function dateOnlyRange(from, to, Op) {
  if (!from && !to) return undefined
  const feltetel = {}
  if (from) feltetel[Op.gte] = from
  if (to) feltetel[Op.lte] = to
  return feltetel
}
