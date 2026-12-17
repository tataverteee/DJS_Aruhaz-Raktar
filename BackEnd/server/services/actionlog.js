import crypto from 'node:crypto'
import { Op, col, fn, literal, where as sqlWhere } from 'sequelize'
import sequelize from '../db.js'
import ActionLog from '../models/ActionLog.js'
import { withTransaction } from '../transaction.js'
import { dateTimeRange } from '../dates.js'

// Tevékenység naplózása az actionlog táblába.
//   req:     az Express kérés (a req.user a bejelentkezett felhasználó)
//   action:  a művelet kódja, pl. 'customer_order_create'
//   details: rövid, emberi olvasásra szánt leírás
//   options.status: 'OK' (alapértelmezett) vagy 'HIBA'
//   options.user:   a felhasználó, ha nem a req.user (pl. bejelentkezéskor)
// A naplózás hibája nem akaszthatja meg a műveletet, ezért itt elkapjuk és csak kiírjuk.
export async function logAction(req, action, details = null, { status = 'OK', user = req?.user } = {}) {
  try {
    await withTransaction((transaction) =>
      ActionLog.create(
        {
          userid: user?.userId ?? null,
          username: user?.username ? String(user.username).slice(0, 64) : null,
          action: String(action).slice(0, 64),
          status,
          serial: crypto.randomUUID(),
          timestamp: new Date(),
          details: details === null ? null : String(details).slice(0, 500),
        },
        { transaction },
      ),
    )
  } catch (err) {
    console.error('Nem sikerült naplózni a tevékenységet:', err)
  }
}

export const formatLogEntry = (e) => ({
  id: e.id,
  userId: e.userid,
  username: e.username,
  action: e.action,
  status: e.status,
  serial: e.serial,
  details: e.details,
  timestamp: e.timestamp,
})

// Az oszlop tartalmazza-e a szöveget (kis- és nagybetűtől függetlenül). Az instr() nem
// ismer jokerkaraktereket, így pl. a "customer_order_create" aláhúzásai is pontosan számítanak.
// A keresőszöveg a sequelize.escape-pel kerül az SQL-be (a fn() szöveges argumentumában a $ jel megduplázódna).
const tartalmazza = (oszlop, szoveg) =>
  sqlWhere(fn('instr', fn('lower', col(oszlop)), fn('lower', literal(sequelize.escape(szoveg)))), { [Op.gt]: 0 })

// Napló lekérdezése szűrőkkel, lapozással (legújabb elöl).
//   user:   felhasználó azonosító (szám) vagy névrészlet
//   action: műveletkód-részlet
//   from, to: ÉÉÉÉ-HH-NN (a "to" napja is benne van)
export async function queryActionLog({ user, action, from, to, page, limit }) {
  const feltetelek = []
  if (user) feltetelek.push(/^\d+$/.test(user) ? { userid: Number(user) } : tartalmazza('username', user))
  if (action) feltetelek.push(tartalmazza('action', action))
  const idoszak = dateTimeRange(from, to, Op)
  if (idoszak) feltetelek.push({ timestamp: idoszak })
  const where = feltetelek.length ? { [Op.and]: feltetelek } : {}

  const { count, rows } = await ActionLog.findAndCountAll({
    where,
    order: [
      ['timestamp', 'DESC'],
      ['id', 'DESC'],
    ],
    offset: (page - 1) * limit,
    limit,
  })
  return { total: count, pages: Math.ceil(count / limit), entries: rows.map(formatLogEntry) }
}
