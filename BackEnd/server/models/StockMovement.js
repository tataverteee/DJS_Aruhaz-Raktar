import { DataTypes } from 'sequelize'
import sequelize from '../db.js'

// Készletmozgások naplója (stockmovements tábla).
//   type: 'nyito'    nyitókészlet
//         'atvetel'  áru átvétel (toplace: ahová került)
//         'kiadas'   áru kiadás egy vásárlói megrendeléshez (fromplace: ahonnan, orderid: a megrendelés)
//         'mozgatas' raktáron belüli mozgatás (fromplace -> toplace)
const StockMovement = sequelize.define('StockMovement', {
  id:        { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  type:      { type: DataTypes.STRING(10), allowNull: false },
  itemid:    { type: DataTypes.INTEGER, allowNull: false },
  quantity:  { type: DataTypes.INTEGER, allowNull: false },
  fromplace: { type: DataTypes.STRING(5), allowNull: true },
  toplace:   { type: DataTypes.STRING(5), allowNull: true },
  orderid:   { type: DataTypes.INTEGER, allowNull: true }, // Szamla.id (csak kiadásnál)
  userid:    { type: DataTypes.INTEGER, allowNull: true }, // ki rögzítette
  createdAt: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
}, {
  tableName: 'stockmovements',
  timestamps: false,
})

export default StockMovement
