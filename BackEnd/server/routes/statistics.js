import { Router } from 'express'
import { requirePermission } from '../auth.js'
import { HttpError } from '../errors.js'
import { dateRangeError, idParam, queryText } from '../validate.js'
import { withTransaction } from '../transaction.js'
import { logAction } from '../services/actionlog.js'
import {
  REPORT_TYPES,
  generateReport,
  getStatistics,
  listReports,
  loadReport,
  readReportInput,
  saveReport,
} from '../services/statistics.js'

const router = Router()

// Teljes cím: /api/statistics

// Az :id mindig szám
router.param('id', idParam)

// Kimutatások listája (a GET /api/reports is ezt használja). ?type= szűrés típusra
export async function reportList(req, res) {
  const type = queryText(req.query.type).toLowerCase()
  if (type && !Object.hasOwn(REPORT_TYPES, type)) {
    throw new HttpError(400, `Ismeretlen kimutatás típus: ${type}. Lehetséges: ${Object.keys(REPORT_TYPES).join(', ')}.`)
  }
  const reports = await listReports({ type: type || undefined })
  res.json({ count: reports.length, types: REPORT_TYPES, reports })
}

// Új kimutatás készítése és mentése (a POST /api/reports is ezt használja)
// törzs: { type: sales|stock|purchase|customers, from?, to? }  (dátum: ÉÉÉÉ-HH-NN)
export async function reportCreate(req, res) {
  const input = readReportInput(req.body)
  const data = await generateReport(input.type, input)
  const report = await withTransaction((t) => saveReport({ ...input, data }, req.user, t))
  await logAction(req, 'report_create', `#${report.id} ${report.title} (${input.from ?? '…'} – ${input.to ?? '…'})`)
  res.status(201).json({ message: 'A kimutatás elkészült.', report })
}

// Statisztikai adatok megtekintése
// jog: statistics_manage
// futtathatja: menedzser, admin
// szűrők (opcionális): ?from=ÉÉÉÉ-HH-NN&to=ÉÉÉÉ-HH-NN
router.get('/', requirePermission('statistics_manage'), async (req, res) => {
  const from = queryText(req.query.from) || undefined
  const to = queryText(req.query.to) || undefined
  const hiba = dateRangeError(from, to)
  if (hiba) return res.status(400).json({ error: hiba })
  res.json(await getStatistics({ from, to }))
})

// Kimutatások listájának megtekintése (a tartalmuk nélkül)
// jog: statistics_manage
// futtathatja: menedzser, admin
router.get('/reports', requirePermission('statistics_manage'), reportList)

// Egy kimutatás a teljes tartalmával
// jog: statistics_manage
// futtathatja: menedzser, admin
router.get('/reports/:id', requirePermission('statistics_manage'), async (req, res) => {
  const report = await loadReport(Number(req.params.id))
  if (!report) throw new HttpError(404, 'Nincs ilyen kimutatás.')
  res.json({ report })
})

// Új kimutatás készítése
// jog: statistics_manage
// futtathatja: menedzser, admin
// törzs: { type, from?, to? }  (type: sales | stock | purchase | customers; dátum: ÉÉÉÉ-HH-NN)
router.post('/reports', requirePermission('statistics_manage'), reportCreate)

export default router
