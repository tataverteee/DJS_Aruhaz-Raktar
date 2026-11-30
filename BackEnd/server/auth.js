import crypto from 'node:crypto'
import { Op } from 'sequelize'
import Token from './models/Token.js'
import User from './models/User.js'
import { hasPermission, ROLE_PERMISSIONS } from './permissions.js'

// Token élettartama (alapból 8 óra, a TOKEN_TTL_HOURS környezeti változóval állítható)
const TOKEN_TTL_MS = (Number(process.env.TOKEN_TTL_HOURS) || 10)/* * 60 * 60*/ * 1000

// A kliensnek visszaküldött felhasználói adatok (jelszó NÉLKÜL)
export function publicUser(user) {
  return {
    userId: user.userId,
    username: user.username,
    role: user.role,
    permissions: ROLE_PERMISSIONS[user.role] ?? [],
  }
}

// Új token létrehozása és mentése az adatbázisba
export async function createToken(user) {
  const token = crypto.randomBytes(32).toString('hex') // 64 hex karakter
  const expiresAt = new Date(Date.now() + TOKEN_TTL_MS)
  await Token.create({ token, userId: user.userId, expiresAt })
  return { token, expiresAt }
}

// Token kiolvasása az "Authorization: Bearer <token>" fejlécből
function readBearer(req) {
  const header = req.get('Authorization') || ''
  const [scheme, value] = header.split(' ')
  return scheme?.toLowerCase() === 'bearer' && value ? value.trim() : null
}

// Lejárt tokenek törlése (indításkor és időnként)
export async function deleteExpiredTokens() {
  await Token.destroy({ where: { expiresAt: { [Op.lt]: new Date() } } })
}

// Middleware: csak érvényes tokennel lehet továbbmenni.
// Siker esetén req.user és req.token beállítva.
export async function requireAuth(req, res, next) {
  try {
    const value = readBearer(req)
    if (!value) return res.status(401).json({ error: 'Hiányzó token. Jelentkezz be.' })

    const token = await Token.findByPk(value, { include: User })
    if (!token || !token.User) {
      return res.status(401).json({ error: 'Érvénytelen token. Jelentkezz be újra.' })
    }
    if (token.expiresAt < new Date()) {
      await token.destroy()
      return res.status(401).json({ error: 'A token lejárt. Jelentkezz be újra.' })
    }

    req.user = token.User
    req.token = token
    next()
  } catch (err) {
    next(err)
  }
}

// Middleware: a bejelentkezett felhasználó szerepkörének rendelkeznie kell a jogosultsággal.
// Használat: router.get('/', requirePermission('warehouse_stock_view'), handler)
export function requirePermission(permission) {
  return [
    requireAuth,
    (req, res, next) => {
      if (!hasPermission(req.user.role, permission)) {
        return res.status(403).json({ error: 'Nincs jogosultságod ehhez a művelethez.', permission })
      }
      next()
    },
  ]
}
