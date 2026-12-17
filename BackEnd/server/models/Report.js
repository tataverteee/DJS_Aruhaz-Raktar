import { DataTypes } from 'sequelize'
import sequelize from '../db.js'

// Elkészített kimutatások (reports tábla).
//   type:     sales | stock | purchase | customers
//   datefrom, dateto: a vizsgált időszak (ÉÉÉÉ-HH-NN), üres = nincs korlát
//   data:     a kimutatás tartalma JSON szövegként
const Report = sequelize.define('Report', {
  id:        { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  type:      { type: DataTypes.STRING(20), allowNull: false },
  datefrom:  { type: DataTypes.DATEONLY, allowNull: true },
  dateto:    { type: DataTypes.DATEONLY, allowNull: true },
  userid:    { type: DataTypes.INTEGER, allowNull: true }, // ki készítette
  createdAt: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
  data:      { type: DataTypes.TEXT, allowNull: false },
}, {
  tableName: 'reports',
  timestamps: false,
})

export default Report
