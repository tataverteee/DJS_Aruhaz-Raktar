import { DataTypes } from 'sequelize'
import sequelize from '../db.js'

// Fizetési módok (Fizetesimod tábla, adatbázisterv v0.8.5), pl. Készpénz, Bankkártya
const Fizetesimod = sequelize.define('Fizetesimod', {
  id:     { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  megnev: { type: DataTypes.STRING(25), allowNull: false, unique: true },
}, {
  tableName: 'Fizetesimod',
  timestamps: false,
})

export default Fizetesimod
