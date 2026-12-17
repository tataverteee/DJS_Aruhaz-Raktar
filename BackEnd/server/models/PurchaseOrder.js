import { DataTypes } from 'sequelize'
import sequelize from '../db.js'

// Beszerzési rendelések: termék rendelése a raktárba (purchaseorders tábla).
// Az állapot a tételekből számolódik: rendelve / reszben_atveve / atveve.
const PurchaseOrder = sequelize.define('PurchaseOrder', {
  id:        { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  userid:    { type: DataTypes.INTEGER, allowNull: true }, // ki rendelte
  createdAt: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
}, {
  tableName: 'purchaseorders',
  timestamps: false,
})

export default PurchaseOrder
