import { DataTypes } from 'sequelize'
import sequelize from '../db.js'

// Terméktípusok (itemtype tábla, adatbázisterv v0.8.5).
// profitkey = haszonkulcs: a beszerzési árra vetített árrés aránya (pl. 0.25 = 25%).
// Eladási ár = beszerzési ár * (1 + profitkey)
const ItemType = sequelize.define('ItemType', {
  id:        { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  name:      { type: DataTypes.STRING(20), allowNull: false, unique: true },
  profitkey: { type: DataTypes.FLOAT, allowNull: true },
}, {
  tableName: 'itemtype',
  timestamps: false,
})

export default ItemType
