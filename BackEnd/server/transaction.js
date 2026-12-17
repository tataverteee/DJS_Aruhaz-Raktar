import sequelize from './db.js'

// Írási műveletek sorba állítása.
// Az SQLite egyszerre csak egy írót enged, ezért az összes írást egymás után futtatjuk.
// Így két egyszerre érkező kérés sem tudja ugyanazt a készletet kétszer kiadni,
// és nem kapunk SQLITE_BUSY hibát.
//
// Használat:
//   const eredmeny = await withTransaction(async (transaction) => { ... })
// A függvényen belül MINDEN lekérdezésnek add át a { transaction }-t!
// Ha a függvény hibát dob, minden változás visszavonódik (rollback).
// FIGYELEM: withTransaction-ön belül ne hívj újabb withTransaction-t vagy serialized-et
// (pl. logAction-t), mert az a sor végére állna, és sosem futna le. Naplózni a tranzakció után kell.
let sor = Promise.resolve()

// Egyetlen, tranzakció nélküli írás sorba állítása (pl. token létrehozása, törlése)
export function serialized(fn) {
  const futas = sor.then(() => fn())
  sor = futas.catch(() => {}) // a hiba a hívóhoz jut, a sor menjen tovább
  return futas
}

export function withTransaction(fn) {
  return serialized(() => sequelize.transaction((transaction) => fn(transaction)))
}
