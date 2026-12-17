import { Op } from 'sequelize'
import { HttpError } from '../errors.js'
import { Megye, Varos, Ugyfel, Szamla } from '../models/index.js'
import { hunLower } from '../validate.js'

// Vásárlók (ugyfelek tábla) kezelése.

// Az áruház saját cége az ugyfelek táblában: a megrendelések (számlák) eladója.
export const SAJAT_CEG_ID = 1

// Ugyfel lekérdezése a város és a megye adataival együtt
export const ugyfelInclude = [
  { model: Varos, as: 'varos', required: true, include: [{ model: Megye, as: 'megye' }] },
]

// Ugyfel (varos és megye kapcsolattal) -> az ügyfélrögzítő űrlap mezőnevei
export const lapit = (u) => ({
  id: u.id,
  cegnev: u.cegnev,
  nev: u.nev,
  utca: u.cim,
  adoszam: u.adoszam,
  email: u.email,
  telefon: u.telefonszam,
  irsz: u.varos.irszam,
  varos: u.varos.varos,
  megye: u.varos.megye.megye,
})

const MEZOK = ['cegnev', 'nev', 'irsz', 'megye', 'varos', 'utca', 'adoszam', 'email', 'telefon']
// A rövid (angol) mezőnevek megfelelői
const ALIAS = { name: 'nev', company: 'cegnev', taxNumber: 'adoszam', phone: 'telefon', county: 'megye' }
// Ezek számként is jöhetnek (pl. "irsz": 1111)
const SZAM_IS_LEHET = ['irsz', 'telefon', 'adoszam']

// Telefonszám egységesítése: szóközök, kötőjelek, zárójelek nélkül, a +36 helyett 06
function normalizePhone(s) {
  let t = s.replace(/[\s\-/().]/g, '')
  if (t.startsWith('+36')) t = `06${t.slice(3)}`
  else if (t.startsWith('0036')) t = `06${t.slice(4)}`
  return t
}

// A kérés törzsének beolvasása. Kétféle formátumot fogad el:
//  1) az ügyfélrögzítő űrlapét: { cegnev, nev, irsz, megye, varos, utca, adoszam, email, telefon }
//  2) a rövid formát: { name, email, phone, address: "1111 Budapest, Fő utca 1.", company?, taxNumber?, county? }
// Csak a megadott mezőket adja vissza (levágott szövegként).
export function readCustomerInput(body) {
  const b = body && typeof body === 'object' && !Array.isArray(body) ? body : {}
  const be = {}
  for (const k of MEZOK) if (b[k] !== undefined) be[k] = b[k]
  for (const [angol, magyar] of Object.entries(ALIAS)) {
    if (be[magyar] === undefined && b[angol] !== undefined) be[magyar] = b[angol]
  }

  // "1111 Budapest, Fő utca 1." -> irsz, varos, utca (ha ezek külön nincsenek megadva)
  if (b.address !== undefined && b.address !== null && be.irsz === undefined && be.varos === undefined && be.utca === undefined) {
    if (typeof b.address !== 'string') throw new HttpError(400, 'A cím (address) szöveg legyen.')
    const m = b.address.trim().match(/^(\d{4})\s+([^,]+?)\s*(?:,\s*(.*))?$/)
    if (!m) {
      throw new HttpError(400, 'A címet „1111 Budapest, Fő utca 1.” formában add meg, vagy külön az irsz, varos, utca mezőkben.')
    }
    be.irsz = m[1]
    be.varos = m[2]
    be.utca = m[3] ?? ''
  }

  for (const [k, v] of Object.entries(be)) {
    if (v === null) be[k] = ''
    else if (typeof v === 'string') be[k] = v.trim()
    else if (typeof v === 'number' && Number.isFinite(v) && SZAM_IS_LEHET.includes(k)) be[k] = String(v)
    else throw new HttpError(400, `A(z) ${k} mező szöveg legyen.`)
  }
  if (be.telefon) be.telefon = normalizePhone(be.telefon)
  return be
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@.]{2,}$/

// Egy teljes vásárló adatainak ellenőrzése (a hosszak az adatbázisterv szerintiek)
export function customerError(c) {
  const v = (k) => c[k] ?? ''
  if (!v('nev')) return 'Add meg a vásárló nevét.'
  if (v('nev').length > 40) return 'A név legfeljebb 40 karakter lehet.'
  if (v('cegnev').length > 40) return 'A cégnév legfeljebb 40 karakter lehet.'
  if (!v('irsz')) return 'Add meg az irányítószámot (irsz).'
  if (!/^[1-9]\d{3}$/.test(v('irsz'))) return 'Az irányítószám 4 számjegyből álljon (pl. 1111).'
  if (!v('varos')) return 'Add meg a települést (varos).'
  if (v('varos').length > 30) return 'A település neve legfeljebb 30 karakter lehet.'
  if (v('megye').length > 30) return 'A megye neve legfeljebb 30 karakter lehet.'
  if (v('utca').length > 50) return 'Az utca, házszám legfeljebb 50 karakter lehet.'
  if (v('adoszam').length > 13) return 'Az adószám legfeljebb 13 karakter lehet (pl. 12345678-1-42).'
  if (!v('email')) return 'Add meg az e-mail címet (email).'
  if (v('email').length > 50 || !EMAIL.test(v('email'))) return 'Érvénytelen e-mail cím.'
  if (!v('telefon')) return 'Add meg a telefonszámot (telefon).'
  if (!/^\d{6,11}$/.test(v('telefon'))) return 'A telefonszám 6–11 számjegy legyen (pl. 06301234567).'
  return null
}

// "Pest vármegye" / "Pest megye" / "pest" -> "pest"
const megyeKulcs = (s) => hunLower(s).replace(/\s+(vár)?megye$/u, '').trim()

// A település megkeresése irányítószám + név alapján. Ha még nincs a Varosok táblában,
// a megadott megyével felvesszük (a megyének léteznie kell).
async function resolveCity(irsz, varos, megye, transaction) {
  const varosok = await Varos.findAll({ where: { irszam: irsz }, transaction })
  const talalt = varosok.find((v) => hunLower(v.varos) === hunLower(varos))
  if (talalt) return talalt

  if (!megye) {
    throw new HttpError(400, `Ismeretlen település: ${irsz} ${varos}. Add meg a megyét (megye) is, és felvesszük.`)
  }
  const megyek = await Megye.findAll({ transaction })
  const m = megyek.find((x) => megyeKulcs(x.megye) === megyeKulcs(megye))
  if (!m) throw new HttpError(400, `Ismeretlen megye: ${megye}.`)
  return Varos.create({ irszam: irsz, varos, megyeid: m.id }, { transaction })
}

export async function loadCustomer(id, transaction) {
  const u = await Ugyfel.findByPk(id, { include: ugyfelInclude, transaction })
  return u ? lapit(u) : null
}

const dbMezok = (c, varosid) => ({
  cegnev: c.cegnev || null,
  nev: c.nev,
  varosid,
  cim: c.utca || null,
  adoszam: c.adoszam || null,
  email: c.email,
  telefonszam: c.telefon,
})

// Új vásárló rögzítése (input: a readCustomerInput eredménye)
export async function createCustomer(input, transaction) {
  const hiba = customerError(input)
  if (hiba) throw new HttpError(400, hiba)
  const varos = await resolveCity(input.irsz, input.varos, input.megye, transaction)
  const u = await Ugyfel.create(dbMezok(input, varos.id), { transaction })
  return loadCustomer(u.id, transaction)
}

// Vásárló módosítása: csak a megadott mezők változnak
export async function updateCustomer(id, input, transaction) {
  if (Object.keys(input).length === 0) {
    throw new HttpError(400, `Add meg a módosítandó adatot (${MEZOK.join(', ')}).`)
  }
  const u = await Ugyfel.findByPk(id, { include: ugyfelInclude, transaction })
  if (!u) throw new HttpError(404, 'Nincs ilyen vásárló.')

  const regi = Object.fromEntries(Object.entries(lapit(u)).map(([k, v]) => [k, v ?? '']))
  const uj = { ...regi, ...input }
  const hiba = customerError(uj)
  if (hiba) throw new HttpError(400, hiba)

  let varosid = u.varosid
  if (input.irsz !== undefined || input.varos !== undefined || input.megye !== undefined) {
    // új település esetén csak a most megadott megyével vesszük fel
    varosid = (await resolveCity(uj.irsz, uj.varos, input.megye, transaction)).id
  }
  await u.update(dbMezok(uj, varosid), { transaction })
  return loadCustomer(id, transaction)
}

// Vásárló törlése: csak akkor, ha nincs megrendelése (az áruház saját cége sosem)
export async function deleteCustomer(id, transaction) {
  const u = await Ugyfel.findByPk(id, { include: ugyfelInclude, transaction })
  if (!u) throw new HttpError(404, 'Nincs ilyen vásárló.')
  if (u.id === SAJAT_CEG_ID) throw new HttpError(409, 'Az áruház saját cégadatai nem törölhetők.')
  const rendelesek = await Szamla.count({ where: { [Op.or]: [{ vevoid: id }, { eladoid: id }] }, transaction })
  if (rendelesek > 0) {
    throw new HttpError(409, `A vásárlóhoz ${rendelesek} megrendelés tartozik, ezért nem törölhető.`)
  }
  await u.destroy({ transaction })
  return lapit(u)
}

// Az összes vásárló név szerint; q: keresőszöveg (bármelyik mezőben, kis/nagybetűtől függetlenül)
export async function listCustomers(q) {
  const rows = await Ugyfel.findAll({ include: ugyfelInclude })
  let lista = rows.map(lapit)
  if (q) {
    const k = hunLower(q)
    const mezok = ['nev', 'cegnev', 'email', 'telefon', 'adoszam', 'utca', 'irsz', 'varos', 'megye']
    lista = lista.filter((c) => mezok.some((m) => hunLower(c[m]).includes(k)))
  }
  return lista.sort((a, b) => a.nev.localeCompare(b.nev, 'hu') || a.id - b.id)
}
