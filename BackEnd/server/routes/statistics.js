import { Router } from 'express'
import { requirePermission } from '../auth.js'
import { dateRangeError } from '../validate.js'

const router = Router()

// Teljes cím: /api/statistics

// Statisztikai adatok megtekintése
// jog: statistics_manage
// futtathatja: menedzser, admin
router.get('/', requirePermission('statistics_manage'), async (req, res) => {
  console.log('Router got request to get statistics')
  res.json({ message: 'Dummy adat: itt a statisztikai adatok jelennek meg.' })
})

// Kimutatások listájának megtekintése
// jog: statistics_manage
// futtathatja: menedzser, admin
router.get('/reports', requirePermission('statistics_manage'), async (req, res) => {
  console.log('Router got request to get reports')
  res.json({ message: 'Dummy adat: itt a kimutatások listája jelenik meg.' })
})

// Új kimutatás készítése
// jog: statistics_manage
// futtathatja: menedzser, admin
// törzs: { type, from?, to? }  (dátum: ÉÉÉÉ-HH-NN)
router.post('/reports', requirePermission('statistics_manage'), async (req, res) => {
  console.log('Router got request to create report', req.body)
  const { type, from, to } = req.body ?? {}
  if (typeof type !== 'string' || !type.trim()) {
    return res.status(400).json({ error: 'Add meg a kimutatás típusát (type).' })
  }
  const hiba = dateRangeError(from, to)
  if (hiba) return res.status(400).json({ error: hiba })
  res.status(201).json({
    message: 'Dummy adat: itt egy új kimutatás készül.',
    report: { type: type.trim(), from, to, createdBy: req.user.username },
  })
})

export default router
