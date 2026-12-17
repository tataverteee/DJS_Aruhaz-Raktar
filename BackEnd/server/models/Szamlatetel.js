import { DataTypes } from 'sequelize'
import sequelize from '../db.js'

// Megrendelés-tételek (szamlatetelek tábla, adatbázisterv v0.8.5).
//   cikkszam:  a termék azonosítója (items.id)
//   mennyiseg: rendelt mennyiség
//   kiadott:   ebből már kiadott mennyiség (áru kiadáskor nő); ha kisebb, mint a mennyiseg,
//              a megrendelés kiadásra vár
//   egysegar:  eladási egységár a rendelés pillanatában (Ft)
const Szamlatetel = sequelize.define('Szamlatetel', {
  id:         { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  // az adatbázisterv szerinti oszlopnév "rendlesid" (a megrendelés = Szamla azonosítója)
  rendelesid: { type: DataTypes.INTEGER, allowNull: false, field: 'rendlesid' },
  cikkszam:   { type: DataTypes.INTEGER, allowNull: false },
  mennyiseg:  { type: DataTypes.INTEGER, allowNull: false },
  egysegar:   { type: DataTypes.INTEGER, allowNull: false },
  kiadott:    { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
}, {
  tableName: 'szamlatetelek',
  timestamps: false,
  // az index mezőinél az adatbázis oszlopneveit kell megadni
  indexes: [{ unique: true, fields: ['rendlesid', 'cikkszam'] }],
})

export default Szamlatetel
