import { DataTypes } from 'sequelize'
import sequelize from '../db.js'

// Tevékenységi napló (actionlog tábla, adatbázisterv v0.8.5).
//   action:   a művelet kódja, pl. login, customer_order_create, goods_issue
//   status:   OK vagy HIBA (pl. sikertelen bejelentkezés)
//   serial:   a bejegyzés egyedi azonosítója (UUID)
//   username: a felhasználó neve a művelet idején (a felhasználó törlése után is megmarad)
//   details:  rövid, emberi olvasásra szánt leírás
const ActionLog = sequelize.define('ActionLog', {
  id:        { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  userid:    { type: DataTypes.INTEGER, allowNull: true },
  username:  { type: DataTypes.STRING, allowNull: true },
  action:    { type: DataTypes.STRING(64), allowNull: false },
  status:    { type: DataTypes.STRING(6), allowNull: true },
  serial:    { type: DataTypes.STRING(64), allowNull: false, unique: true },
  timestamp: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
  details:   { type: DataTypes.TEXT, allowNull: true },
}, {
  tableName: 'actionlog',
  timestamps: false,
})

export default ActionLog
