import { Router } from 'express'
import { requirePermission } from '../auth.js'
import { dateRangeError } from '../validate.js'

const router = Router()

// Teljes cím: /api/activity
// A server.js-ben kell felvenni:
//   import activityRouter from './routes/activity.js'
//   app.use('/api/activity', activityRouter)

// Tevékenységi napló megtekintése
// jog: activity_log_view
// futtathatja: admin
// szűrők (opcionális): ?user=&action=&from=ÉÉÉÉ-HH-NN&to=ÉÉÉÉ-HH-NN&page=&limit=
router.get('/', requirePermission('activity_log_view'), async (req, res) => {
  console.log('Router got request to get activity log', req.query)
  const { user, action, from, to } = req.query

  const hiba = dateRangeError(from, to)
  if (hiba) return res.status(400).json({ error: hiba })

  const page = Math.max(parseInt(req.query.page, 10) || 1, 1)
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 50, 1), 200)

  res.json({
    message: 'Dummy adat: itt a tevékenységi napló jelenik meg.',
    filters: { user, action, from, to, page, limit },
  })
})

export default router
