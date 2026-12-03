import { Router } from 'express'

const router = Router()

// Teljes cím: /api/statistics

// Termék rendelése a raktárba
// jog: product_order_to_warehouse
router.get('/', async (req, res) => {
  console.log('Router got request to get statistics')
  res.json({ message: 'Dummy adat: itt a termékkekből kiszíámított statisztikák jellennek meg' })
})