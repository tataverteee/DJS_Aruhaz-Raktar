import { Router } from 'express'
import { requirePermission } from '../auth.js'
import { dateRangeError, queryText } from '../validate.js'
import { queryActionLog } from '../services/actionlog.js'

const router = Router()

// Teljes cím: /api/activity

// Tevékenységi napló megtekintése (a legújabb elöl, lapozva)
// jog: activity_log_view
// futtathatja: admin
// szűrők (opcionális): ?user=&action=&from=ÉÉÉÉ-HH-NN&to=ÉÉÉÉ-HH-NN&page=&limit=
//   user:   felhasználó azonosító (szám) vagy névrészlet
//   action: műveletkód-részlet, pl. login, customer_order_create, goods_
router.get('/', requirePermission('activity_log_view'), async (req, res) => {
  const user = queryText(req.query.user)
  const action = queryText(req.query.action)
  const from = queryText(req.query.from) || undefined
  const to = queryText(req.query.to) || undefined

  const hiba = dateRangeError(from, to)
  if (hiba) return res.status(400).json({ error: hiba })

  const page = Math.min(Math.max(parseInt(queryText(req.query.page), 10) || 1, 1), 1_000_000)
  const limit = Math.min(Math.max(parseInt(queryText(req.query.limit), 10) || 50, 1), 200)

  const { total, pages, entries } = await queryActionLog({ user, action, from, to, page, limit })
  res.json({
    total,
    page,
    limit,
    pages,
    filters: { user: user || null, action: action || null, from: from ?? null, to: to ?? null, page, limit },
    entries,
  })
})

export default router
