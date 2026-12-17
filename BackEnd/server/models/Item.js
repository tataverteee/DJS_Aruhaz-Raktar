import { DataTypes } from 'sequelize'
import sequelize from '../db.js'

// Termékek (items tábla, adatbázisterv v0.8.5). Az id egyben a cikkszám.
//   stock:        a teljes raktárkészlet (= az itemlocations sorok összege)
//   storageplace: az alapértelmezett raktárhely, pl. "A-01" (ide kerül az átvett áru, ha nincs más megadva)
//   price:        beszerzési egységár (Ft); az eladási ár a terméktípus haszonkulcsából számolódik
const Item = sequelize.define('Item', {
  id:           { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  // az adatbázisban az oszlop neve "type" (a terméktípus azonosítója), a modellben typeid
  typeid:       { type: DataTypes.INTEGER, allowNull: true, field: 'type' },
  name:         { type: DataTypes.STRING(50), allowNull: false, unique: true },
  stock:        { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  storageplace: { type: DataTypes.STRING(5), allowNull: true },
  price:        { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
}, {
  tableName: 'items',
  timestamps: false,
})

export default Item
