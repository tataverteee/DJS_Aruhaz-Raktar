import { DataTypes } from 'sequelize'
import sequelize from '../db.js'

// Vásárlói megrendelések / számlák (Szamla tábla, adatbázisterv v0.8.5).
//   eladoid: az eladó = az áruház saját cége az ugyfelek táblában
//   vevoid:  a vásárló (ugyfelek.id)
//   keltdatum: a rögzítés napja, teljesitesdatum: a teljesítés napja,
//   fizeteshatardate: fizetési határidő (alapból a teljesítés napja + 8 nap)
//   userid: ki rögzítette (users.userId)
const Szamla = sequelize.define('Szamla', {
  id:               { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  eladoid:          { type: DataTypes.INTEGER, allowNull: true },
  vevoid:           { type: DataTypes.INTEGER, allowNull: false },
  // az adatbázisban az oszlop neve "fizetesimod", a modellben fizetesimodid
  fizetesimodid:    { type: DataTypes.INTEGER, allowNull: true, field: 'fizetesimod' },
  keltdatum:        { type: DataTypes.DATEONLY, allowNull: false },
  teljesitesdatum:  { type: DataTypes.DATEONLY, allowNull: false },
  fizeteshatardate: { type: DataTypes.DATEONLY, allowNull: false },
  userid:           { type: DataTypes.INTEGER, allowNull: true },
}, {
  tableName: 'Szamla',
  timestamps: false,
})

export default Szamla
