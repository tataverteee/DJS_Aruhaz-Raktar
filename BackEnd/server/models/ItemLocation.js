import { DataTypes } from 'sequelize'
import sequelize from '../db.js'

// Készlet raktárhelyenként (itemlocations tábla): melyik termékből melyik helyen mennyi van.
// Egy termék több helyen is lehet (pl. A-01 és A-02); a mennyiségek összege = items.stock.
// Ha egy helyről elfogy az áru, a sor törlődik.
const ItemLocation = sequelize.define('ItemLocation', {
  id:           { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  itemid:       { type: DataTypes.INTEGER, allowNull: false },
  storageplace: { type: DataTypes.STRING(5), allowNull: false },
  quantity:     { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
}, {
  tableName: 'itemlocations',
  timestamps: false,
  // az index mezőinél az adatbázis oszlopneveit kell megadni
  indexes: [{ unique: true, fields: ['itemid', 'storageplace'] }],
})

export default ItemLocation
