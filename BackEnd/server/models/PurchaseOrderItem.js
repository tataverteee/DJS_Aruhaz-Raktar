import { DataTypes } from 'sequelize'
import sequelize from '../db.js'

// A beszerzési rendelések tételei (purchaseorderitems tábla).
//   quantity: rendelt mennyiség
//   received: ebből már átvett mennyiség (áru átvételkor nő)
//   price:    beszerzési egységár a rendelés pillanatában (Ft)
const PurchaseOrderItem = sequelize.define('PurchaseOrderItem', {
  id:         { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  purchaseid: { type: DataTypes.INTEGER, allowNull: false },
  itemid:     { type: DataTypes.INTEGER, allowNull: false },
  quantity:   { type: DataTypes.INTEGER, allowNull: false },
  received:   { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  price:      { type: DataTypes.INTEGER, allowNull: false },
}, {
  tableName: 'purchaseorderitems',
  timestamps: false,
  indexes: [{ unique: true, fields: ['purchaseid', 'itemid'] }],
})

export default PurchaseOrderItem
