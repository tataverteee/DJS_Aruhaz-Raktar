import { DataTypes } from 'sequelize'
import { sequelize } from '../db.js'
// A többi modell külön fájlban van; itt kötjük össze őket (kapcsolatok), és innen
// egy helyről importálhatók: import { Item, Szamla, ... } from '../models/index.js'
import User from './User.js'
import Token from './Token.js'
import ItemType from './ItemType.js'
import Item from './Item.js'
import ItemLocation from './ItemLocation.js'
import StockMovement from './StockMovement.js'
import PurchaseOrder from './PurchaseOrder.js'
import PurchaseOrderItem from './PurchaseOrderItem.js'
import Fizetesimod from './Fizetesimod.js'
import Szamla from './Szamla.js'
import Szamlatetel from './Szamlatetel.js'
import ActionLog from './ActionLog.js'
import Report from './Report.js'

const { INTEGER, STRING } = DataTypes

// A táblanevek az adatbázisterv szerintiek (Megyek, Varosok, ugyfelek).
// MySQL/Linux alatt a kis- és nagybetű számít, ott igazítsd a tényleges nevekhez.

export const Megye = sequelize.define(
  'Megye',
  {
    id: { type: INTEGER, primaryKey: true, autoIncrement: true },
    megye: { type: STRING(30), allowNull: false },
  },
  { tableName: 'Megyek', timestamps: false },
)

export const Varos = sequelize.define(
  'Varos',
  {
    id: { type: INTEGER, primaryKey: true, autoIncrement: true },
    irszam: { type: STRING(4), allowNull: false },
    varos: { type: STRING(30), allowNull: false },
    // az adatbázisban az idegen kulcs oszlopa is "megye" nevű, a modellben megyeid
    megyeid: { type: INTEGER, allowNull: false, field: 'megye' },
  },
  { tableName: 'Varosok', timestamps: false },
)

export const Ugyfel = sequelize.define(
  'Ugyfel',
  {
    id: { type: INTEGER, primaryKey: true, autoIncrement: true },
    cegnev: { type: STRING(40), validate: { len: [0, 40] } },
    nev: { type: STRING(40), allowNull: false, validate: { notEmpty: true, len: [1, 40] } },
    varosid: { type: INTEGER, allowNull: false },
    cim: { type: STRING(50), validate: { len: [0, 50] } },
    adoszam: { type: STRING(13), validate: { len: [0, 13] } },
    email: { type: STRING(50), allowNull: false, validate: { isEmail: true, len: [3, 50] } },
    telefonszam: { type: STRING(11), allowNull: false, validate: { notEmpty: true, len: [1, 11] } },
  },
  { tableName: 'ugyfelek', timestamps: false },
)

Megye.hasMany(Varos, { foreignKey: 'megyeid', as: 'varosok' })
Varos.belongsTo(Megye, { foreignKey: 'megyeid', as: 'megye' })
Varos.hasMany(Ugyfel, { foreignKey: 'varosid', as: 'ugyfelek' })
Ugyfel.belongsTo(Varos, { foreignKey: 'varosid', as: 'varos' })

// ---- A többi tábla kapcsolatai ---------------------------------------------
// RESTRICT: nem törölhető, amíg hivatkoznak rá; CASCADE: vele együtt törlődik;
// SET NULL: a hivatkozás kiürül (pl. törölt felhasználó a naplóban)
const RESTRICT = { onDelete: 'RESTRICT', onUpdate: 'CASCADE' }
const CASCADE = { onDelete: 'CASCADE', onUpdate: 'CASCADE' }
const SET_NULL = { onDelete: 'SET NULL', onUpdate: 'CASCADE' }

// Termékek, terméktípusok, raktárhelyek
ItemType.hasMany(Item, { foreignKey: 'typeid', as: 'items', ...RESTRICT })
Item.belongsTo(ItemType, { foreignKey: 'typeid', as: 'itemtype', ...RESTRICT })
Item.hasMany(ItemLocation, { foreignKey: 'itemid', as: 'locations', ...CASCADE })
ItemLocation.belongsTo(Item, { foreignKey: 'itemid', as: 'item', ...CASCADE })

// Készletmozgások
StockMovement.belongsTo(Item, { foreignKey: 'itemid', as: 'item', ...RESTRICT })
StockMovement.belongsTo(Szamla, { foreignKey: 'orderid', as: 'order', ...RESTRICT })
StockMovement.belongsTo(User, { foreignKey: 'userid', as: 'user', ...SET_NULL })

// Beszerzés (termék rendelése a raktárba)
PurchaseOrder.belongsTo(User, { foreignKey: 'userid', as: 'user', ...SET_NULL })
PurchaseOrder.hasMany(PurchaseOrderItem, { foreignKey: 'purchaseid', as: 'items', ...CASCADE })
PurchaseOrderItem.belongsTo(PurchaseOrder, { foreignKey: 'purchaseid', as: 'purchase', ...CASCADE })
PurchaseOrderItem.belongsTo(Item, { foreignKey: 'itemid', as: 'item', ...RESTRICT })

// Vásárlói megrendelések (számlák) és tételeik
Szamla.belongsTo(Ugyfel, { foreignKey: 'eladoid', as: 'elado', ...RESTRICT })
Szamla.belongsTo(Ugyfel, { foreignKey: 'vevoid', as: 'vevo', ...RESTRICT })
Szamla.belongsTo(Fizetesimod, { foreignKey: 'fizetesimodid', as: 'fizetesimod', ...RESTRICT })
Szamla.belongsTo(User, { foreignKey: 'userid', as: 'user', ...SET_NULL })
Szamla.hasMany(Szamlatetel, { foreignKey: 'rendelesid', as: 'tetelek', ...CASCADE })
Szamlatetel.belongsTo(Szamla, { foreignKey: 'rendelesid', as: 'szamla', ...CASCADE })
Szamlatetel.belongsTo(Item, { foreignKey: 'cikkszam', as: 'item', ...RESTRICT })

// Napló, kimutatások
ActionLog.belongsTo(User, { foreignKey: 'userid', as: 'user', ...SET_NULL })
Report.belongsTo(User, { foreignKey: 'userid', as: 'user', ...SET_NULL })

export {
  sequelize,
  User,
  Token,
  ItemType,
  Item,
  ItemLocation,
  StockMovement,
  PurchaseOrder,
  PurchaseOrderItem,
  Fizetesimod,
  Szamla,
  Szamlatetel,
  ActionLog,
  Report,
}
